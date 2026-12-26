// =====================================================================
// بيانات وهمية للفرونت (MSW): بترد على نفس طلبات الباك بدون سيرفر.
// - fixtures.json: ردود حقيقية مسحوبة من الباك (seed + generate-grades).
// - ai.json: بيانات الـ endpoints المقترحة لتوليد الجريدة (لسا مش بالباك).
// التعديلات (إضافة، حذف، نشر...) بتنحفظ بالـ sessionStorage لحد ما تسكّر التبويب.
// لترجع كل إشي لأوله: اكتب mockReset() بالـ Console.
// =====================================================================
import { http, HttpResponse, delay } from 'msw';
import fixtures from './data/fixtures.json';
import aiData from './data/ai.json';

const API = (import.meta.env.VITE_API_URL || 'http://localhost:4000').replace(/\/+$/, '');
const PASSWORD = 'Masar@123';
const STATE_KEY = 'mock:state';
const ROLE_KEY = 'mock:role';

const clone = (x) => JSON.parse(JSON.stringify(x));
const F = (key) => clone(fixtures[key]);

// ---------- الحالة اللي بتتغيّر ----------
function initialState() {
  return {
    announcements: F('admin.announcements'),
    gazette: F('admin.gazette'),
    details: F('admin.gazette.sections.details'),
    ownTimes: F('admin.gazette.sections.ownTimes'),
    formData: F('admin.gazette.sections.form-data'),
    controlCenter: F('admin.control-center'),
    examStatus: fixtures['admin.exams'].status,
    honor: F('admin.honor-board'),
    officeHours: F('instructor.office-hours'),
    profile: F('instructor.profile'),
    draft: null, // null = ما في مسودة، وإلا مصفوفة sectionId
    ai: { scenario: null, startedAt: null },
    rules: clone(aiData.rules),
    limits: clone(aiData.limits),
    offerings: clone(aiData.courseOfferings),
  };
}

let state;
function load() {
  try {
    state = JSON.parse(sessionStorage.getItem(STATE_KEY)) || initialState();
  } catch {
    state = initialState();
  }
}
function save() {
  try {
    sessionStorage.setItem(STATE_KEY, JSON.stringify(state));
  } catch {
    /* التخزين ممتلئ أو مقفول: بنكمل بالذاكرة */
  }
}
load();

if (typeof window !== 'undefined') {
  window.mockReset = () => {
    sessionStorage.removeItem(STATE_KEY);
    sessionStorage.removeItem(ROLE_KEY);
    window.location.reload();
  };
}

// ---------- أدوات ----------
const ok = (data, status = 200) => HttpResponse.json(data, { status });
const fail = (status, message, extra = {}) => HttpResponse.json({ message, ...extra }, { status });
const getRole = () => sessionStorage.getItem(ROLE_KEY);
const roleKey = { STUDENT: 'student', INSTRUCTOR: 'instructor', ADMIN: 'admin' };

// كل طلب: تأخير بسيط عشان تبين حالات التحميل، وبعدها فحص الدخول والدور
function route(method, path, roles, fn) {
  return http[method](`${API}${path}`, async (info) => {
    await delay(250);
    if (roles) {
      const role = getRole();
      if (!role) return fail(401, 'غير مسجل دخول');
      if (!roles.includes(role)) return fail(403, 'غير مسموح لك بالوصول');
    }
    const body = ['post', 'put', 'patch'].includes(method)
      ? await info.request.clone().json().catch(() => ({}))
      : undefined;
    const result = await fn({ ...info, body: body || {}, url: new URL(info.request.url) });
    save();
    return result;
  });
}

const ANY = ['STUDENT', 'INSTRUCTOR', 'ADMIN'];
const STUDENT = ['STUDENT'];
const INSTRUCTOR = ['INSTRUCTOR'];
const ADMIN = ['ADMIN'];

// ---------- جدول الطالب: التعارض والساعات ----------
const DAY_OF_LETTER = { 'ح': 0, 'ن': 1, 'ث': 2, 'ر': 3, 'خ': 4 };
const toMin = (t) => {
  const [h, m] = t.trim().split(':').map(Number);
  return h * 60 + m;
};
function slotOf(o) {
  const [start, end] = o.time.split('-').map(toMin);
  return { days: o.days.split(' ').map((l) => DAY_OF_LETTER[l]), start, end };
}
function overlaps(a, b) {
  const x = slotOf(a);
  const y = slotOf(b);
  return x.days.some((d) => y.days.includes(d)) && x.start < y.end && y.start < x.end;
}
const optionsFixture = () => fixtures['student.schedule.options'];
const gazettePublished = () => state.gazette.status === 'PUBLISHED';

function draftOptions() {
  const all = optionsFixture().options;
  return (state.draft || []).map((id) => all.find((o) => o.sectionId === id)).filter(Boolean);
}
function buildOptions() {
  const base = optionsFixture();
  const draft = draftOptions();
  const hours = draft.reduce((s, o) => s + o.hours, 0);
  return {
    ...clone(base),
    currentHours: hours,
    options: base.options.map((o) => {
      const clash = draft.find((d) => d.sectionId !== o.sectionId && overlaps(d, o));
      const inDraft = draft.some((d) => d.code === o.code);
      return {
        ...o,
        inDraft,
        conflict: Boolean(clash),
        conflictWith: clash ? clash.code : null,
        exceedsLimit: !inDraft && hours + o.hours > base.limit,
      };
    }),
  };
}
function buildSchedule() {
  const data = F('student.schedule');
  if (!gazettePublished()) return { ...data, target: null };
  if (state.draft === null) return data;
  const draft = draftOptions();
  const items = draft.map((o) => {
    const clash = draft.find((d) => d.sectionId !== o.sectionId && overlaps(d, o));
    return {
      sectionId: o.sectionId,
      code: o.code,
      name: o.name,
      days: o.days,
      time: o.time,
      room: o.room,
      hours: o.hours,
      doctor: { name: o.doctor },
      conflictWith: clash ? clash.code : null,
    };
  });
  const clash = items.find((i) => i.conflictWith);
  data.target.draft = { totalHours: items.reduce((s, i) => s + i.hours, 0), items };
  if (clash) {
    data.target.canConfirm = false;
    data.target.confirmBlockedReason = `في تعارض بين ${clash.code} و ${clash.conflictWith}، عدّل جدولك`;
  }
  return data;
}

// ---------- الجريدة: صف بالجدول من تفاصيل الشعبة ----------
function rowOf(detail) {
  const s = detail.section;
  return {
    id: s.sectionId,
    code: s.course.code,
    name: s.course.name,
    section: `شعبة ${s.number}`,
    doctor: s.instructorName,
    days: s.daysLabel,
    time: `${s.start} - ${s.end}`,
    room: s.roomName,
  };
}
const fdCourse = (id) => state.formData.courses.find((c) => c.courseId === Number(id));
const fdInstructor = (id) => state.formData.instructors.find((i) => i.instructorId === Number(id));
const fdRoom = (id) => state.formData.rooms.find((r) => r.roomId === Number(id));
const timesKey = (course) => `${course.hours}-${course.isLab}`;
const newTimesFor = (course) => {
  const all = fixtures['admin.gazette.sections.newTimes'];
  return clone(all[timesKey(course)] || all['3-false']);
};
function findSlot(course, body) {
  if (!Array.isArray(body.days) || body.days.length === 0) return 'days لازم تكون مصفوفة أرقام، مثل [0, 2, 4]';
  if (typeof body.start !== 'string' || !/^\d{2}:\d{2}$/.test(body.start)) return 'start لازم يكون بصيغة HH:MM، مثل "08:30"';
  const wanted = [...body.days].sort((a, b) => a - b).join(',');
  const slot = newTimesFor(course).times.find((t) => t.days.join(',') === wanted && t.start === body.start);
  return slot || 'هاد الوقت مش من الأوقات المسموحة لهاي المادة';
}

// ---------- مركز التحكم: تنبيهات الدكاترة المعطّلين ----------
function refreshInstructorWarnings(cc) {
  const others = cc.closeCheck.warnings.filter((w) => !w.title.includes('حسابه معطّل'));
  const locked = cc.instructors
    .filter((i) => !i.isActive && i.sections.next > 0)
    .map((i) => ({
      title: `${i.name} حسابه معطّل وإله ${i.sections.next} شعب بجريدة الفصل الجاي`,
      detail: 'عدّل شعبه لدكتور ثاني من الجريدة، أو فعّل حسابه',
    }));
  cc.closeCheck.warnings = [...others, ...locked];
  cc.stats.instructors.active = cc.instructors.filter((i) => i.isActive).length;
  cc.stats.instructors.inactive = cc.instructors.filter((i) => !i.isActive).length;
}

// ---------- توليد الجريدة بالـ AI (endpoints مقترحة) ----------
// السيناريو من localStorage.setItem('mock:ai', ...):
//   auto (الافتراضي): بيبلّش لما تكبس، وبيخلص بنجاح بعد 20 ثانية
//   idle | running | succeeded | failed | precheck
const AUTO_SECONDS = 20;
function aiScenario() {
  return localStorage.getItem('mock:ai') || 'auto';
}
function aiPrecheck() {
  const offered = state.offerings.filter((c) => c.offered);
  const noTeacher = offered.filter((c) => c.qualifiedInstructors === 0);
  const issues = noTeacher.map((c) => `المادة ${c.code} ${c.name} ما إلها دكتور حاططها بالمواد اللي بقدر أدرّسها`);
  if (aiScenario() === 'precheck' && issues.length === 0) {
    issues.push('المادة 0613342 مختبر برمجة الانترنت ما إلها دكتور حاططها بالمواد اللي بقدر أدرّسها');
  }
  return {
    ok: issues.length === 0,
    issues,
    offeredCourses: offered.length,
    activeInstructors: state.controlCenter.instructors.filter((i) => i.isActive && i.nextSemester.isAvailable).length,
  };
}
const minutesAgo = (m) => new Date(Date.now() - m * 60000).toISOString();
function aiRun() {
  const scenario = aiScenario();
  const base = {
    id: 12,
    startedBy: { name: 'مدير النظام' },
    limits: clone(state.limits),
  };
  const summary = {
    sections: 117,
    outsideSections: 7,
    instructors: 23,
    durationMinutes: 83,
    notOffered: clone(aiData.notOffered),
  };
  if (scenario === 'running') {
    return { ...base, status: 'RUNNING', startedAt: minutesAgo(35), finishedAt: null, error: null, summary: null };
  }
  if (scenario === 'succeeded') {
    return { ...base, status: 'SUCCEEDED', startedAt: minutesAgo(90), finishedAt: minutesAgo(7), error: null, summary };
  }
  if (scenario === 'failed') {
    return {
      ...base,
      status: 'FAILED',
      startedAt: minutesAgo(130),
      finishedAt: minutesAgo(10),
      error: 'انتهى الوقت قبل ما يلاقي جدول كامل (Time limit reached before a complete timetable was found)',
      summary: null,
    };
  }
  if (scenario === 'auto' && state.ai.startedAt) {
    const seconds = (Date.now() - new Date(state.ai.startedAt).getTime()) / 1000;
    if (seconds < AUTO_SECONDS) {
      return { ...base, status: 'RUNNING', startedAt: state.ai.startedAt, finishedAt: null, error: null, summary: null };
    }
    const finishedAt = new Date(new Date(state.ai.startedAt).getTime() + AUTO_SECONDS * 1000).toISOString();
    return { ...base, status: 'SUCCEEDED', startedAt: state.ai.startedAt, finishedAt, error: null, summary: { ...summary, durationMinutes: 1 } };
  }
  return null; // idle، أو auto قبل ما يكبس
}

// =====================================================================
// الـ handlers
// =====================================================================
export const handlers = [
  // ---------------- auth ----------------
  route('post', '/auth/login', null, ({ body }) => {
    const id = typeof body.universityId === 'string' ? body.universityId.trim() : '';
    if (!id || !body.password) return fail(400, 'الرقم الجامعي وكلمة المرور مطلوبان');
    if (body.password !== PASSWORD) return fail(401, 'الرقم الجامعي أو كلمة المرور غير صحيحة');
    const role = id === 'admin' ? 'ADMIN' : /^9\d{3}$/.test(id) ? 'INSTRUCTOR' : 'STUDENT';
    const locked = state.controlCenter.instructors.find((i) => i.universityId === id && !i.isActive);
    if (locked) return fail(403, 'الحساب معطّل');
    sessionStorage.setItem(ROLE_KEY, role);
    return ok(F(`${roleKey[role]}.login`));
  }),
  route('post', '/auth/logout', null, () => {
    sessionStorage.removeItem(ROLE_KEY);
    return ok({ message: 'تم تسجيل الخروج' });
  }),
  route('get', '/auth/me', ANY, () => ok(F(`${roleKey[getRole()]}.auth.me`))),
  route('get', '/semester/current', ANY, () => ok(F(`${roleKey[getRole()]}.semester.current`))),

  // ---------------- student ----------------
  route('get', '/student/homepage', STUDENT, () => ok(F('student.homepage'))),
  route('get', '/student/study-plan', STUDENT, () => ok(F('student.study-plan'))),
  route('get', '/student/announcements', STUDENT, () => ok(clone(state.announcements))),
  route('get', '/student/gazette', STUDENT, () =>
    gazettePublished() ? ok(F('student.gazette')) : ok({ semester: null, sections: [] }),
  ),
  route('get', '/student/honor-board', STUDENT, ({ url }) => {
    const id = url.searchParams.get('semesterId');
    if (id === null) return ok(F('student.honor-board'));
    const data = fixtures['student.honor-board.bySemester'][id];
    return data ? ok(clone(data)) : fail(404, 'الفصل غير موجود');
  }),
  route('get', '/student/schedule', STUDENT, () => ok(buildSchedule())),
  route('get', '/student/schedule/options', STUDENT, () =>
    gazettePublished() ? ok(buildOptions()) : fail(400, 'لا توجد جريدة منشورة حالياً'),
  ),
  route('post', '/student/schedule/draft/items', STUDENT, ({ body }) => {
    const option = buildOptions().options.find((o) => o.sectionId === Number(body.sectionId));
    if (!option) return fail(404, 'الشعبة غير متاحة إلك');
    if (option.inDraft) return fail(400, `المادة ${option.code} موجودة بجدولك`);
    if (option.exceedsLimit) return fail(400, 'تجاوزت الحد الأقصى للساعات');
    state.draft = [...(state.draft || []), option.sectionId];
    return ok({ message: `تمت إضافة ${option.code}` }, 201);
  }),
  route('patch', '/student/schedule/draft/items/:sectionId', STUDENT, ({ params, body }) => {
    const oldId = Number(params.sectionId);
    if (!(state.draft || []).includes(oldId)) return fail(404, 'الشعبة غير موجودة في جدولك');
    const all = optionsFixture().options;
    const old = all.find((o) => o.sectionId === oldId);
    const next = all.find((o) => o.sectionId === Number(body.sectionId));
    if (!next || next.code !== old.code) return fail(400, 'رقم الشعبة الجديدة غير صالح');
    state.draft = state.draft.map((id) => (id === oldId ? next.sectionId : id));
    return ok({ message: `تم الاستبدال بـ ${next.code} (${next.section})` });
  }),
  route('delete', '/student/schedule/draft/items/:sectionId', STUDENT, ({ params }) => {
    const id = Number(params.sectionId);
    if (!(state.draft || []).includes(id)) return fail(404, 'الشعبة غير موجودة في جدولك');
    const option = optionsFixture().options.find((o) => o.sectionId === id);
    state.draft = state.draft.filter((x) => x !== id);
    return ok({ message: `تم حذف ${option.code}` });
  }),
  route('post', '/student/schedule/confirm', STUDENT, () => {
    const target = buildSchedule().target;
    return fail(400, target?.confirmBlockedReason || 'لا توجد جريدة منشورة حالياً');
  }),

  // ---------------- instructor ----------------
  route('get', '/instructor/schedule', INSTRUCTOR, () => ok(F('instructor.schedule'))),
  route('get', '/instructor/sections/:sectionId/students', INSTRUCTOR, ({ params }) => {
    const data = fixtures['instructor.sections.students'][params.sectionId];
    return data ? ok(clone(data)) : fail(404, 'الشعبة غير موجودة أو مش إلك');
  }),
  route('get', '/instructor/office-hours', INSTRUCTOR, () => ok(clone(state.officeHours))),
  route('put', '/instructor/office-hours', INSTRUCTOR, ({ body }) => {
    if (!Array.isArray(body.periods)) return fail(400, 'periods لازم تكون مصفوفة');
    state.officeHours.days = state.officeHours.days.map((d) => ({
      ...d,
      periods: body.periods
        .filter((p) => p.dayOfWeek === d.dayOfWeek)
        .map((p) => ({ start: p.start, end: p.end }))
        .sort((a, b) => a.start.localeCompare(b.start)),
    }));
    return ok({ message: 'تم حفظ الساعات المكتبية', count: body.periods.length });
  }),
  route('get', '/instructor/profile', INSTRUCTOR, () => ok(clone(state.profile))),
  route('put', '/instructor/profile', INSTRUCTOR, ({ body }) => {
    if (typeof body.isAvailable !== 'boolean') return fail(400, 'isAvailable لازم يكون true أو false');
    if (typeof body.acceptsExtraLoad !== 'boolean') return fail(400, 'acceptsExtraLoad لازم يكون true أو false');
    if (!Array.isArray(body.courseIds)) return fail(400, 'courseIds لازم تكون مصفوفة أرقام');
    const ids = new Set(body.courseIds.map(Number));
    state.profile.settings = { isAvailable: body.isAvailable, acceptsExtraLoad: body.acceptsExtraLoad };
    state.profile.courses = state.profile.courses.map((c) => ({ ...c, selected: ids.has(c.courseId) }));
    state.profile.selectedCount = state.profile.courses.filter((c) => c.selected).length;
    return ok({
      message: `تم حفظ بياناتك ورغباتك لـ ${state.profile.semester.label}`,
      selectedCount: state.profile.selectedCount,
    });
  }),

  // ---------------- admin: الجريدة ----------------
  route('get', '/admin/gazette', ADMIN, () => ok(clone(state.gazette))),
  route('patch', '/admin/gazette/publish', ADMIN, () => {
    if (state.gazette.sections.length === 0) return fail(400, 'ما في شعب بالجريدة');
    state.gazette.status = 'PUBLISHED';
    return ok({ message: `تم نشر جريدة ${state.gazette.semester.label}` });
  }),
  route('patch', '/admin/gazette/unpublish', ADMIN, () => {
    state.gazette.status = 'DRAFT';
    return ok({ message: `تم إلغاء نشر جريدة ${state.gazette.semester.label}` });
  }),
  route('get', '/admin/gazette/sections/form-data', ADMIN, () => ok(clone(state.formData))),
  route('get', '/admin/gazette/sections/times', ADMIN, ({ url }) => {
    const course = fdCourse(url.searchParams.get('courseId'));
    if (!course) return fail(404, 'المادة غير موجودة');
    if (!fdInstructor(url.searchParams.get('instructorId'))) return fail(404, 'الدكتور غير موجود أو غير متاح بهاد الفصل');
    if (!fdRoom(url.searchParams.get('roomId'))) return fail(404, 'القاعة غير موجودة');
    const data = newTimesFor(course);
    data.course = { courseId: course.courseId, code: course.code, name: course.name, isLab: course.isLab };
    return ok(data);
  }),
  route('post', '/admin/gazette/sections', ADMIN, ({ body }) => {
    const course = fdCourse(body.courseId);
    const instructor = fdInstructor(body.instructorId);
    const room = fdRoom(body.roomId);
    if (!course) return fail(404, 'المادة غير موجودة');
    if (!instructor) return fail(404, 'الدكتور غير موجود أو غير متاح بهاد الفصل');
    if (!room) return fail(404, 'القاعة غير موجودة');
    const slot = findSlot(course, body);
    if (typeof slot === 'string') return fail(400, slot);
    const id = Math.max(0, ...state.gazette.sections.map((s) => s.id)) + 1;
    const detail = {
      semester: clone(state.gazette.semester),
      section: {
        sectionId: id,
        number: course.nextSectionNumber,
        status: state.gazette.status,
        course: { courseId: course.courseId, code: course.code, name: course.name, hours: course.hours, isLab: course.isLab },
        instructorId: instructor.instructorId,
        instructorName: instructor.name,
        roomId: room.roomId,
        roomName: room.name,
        days: slot.days,
        daysLabel: slot.daysLabel,
        start: slot.start,
        end: slot.end,
        inDrafts: 0,
      },
    };
    state.details[id] = detail;
    const times = newTimesFor(course);
    times.times = times.times.map((t) => ({ ...t, current: t.start === slot.start && t.daysLabel === slot.daysLabel }));
    state.ownTimes[id] = times;
    course.nextSectionNumber += 1;
    course.sectionsCount += 1;
    const row = rowOf(detail);
    state.gazette.sections.push(row);
    return ok({ message: `تمت إضافة ${course.code} ${course.name} شعبة ${detail.section.number}`, section: row }, 201);
  }),
  route('get', '/admin/gazette/sections/:sectionId', ADMIN, ({ params }) => {
    const d = state.details[params.sectionId];
    return d ? ok(clone(d)) : fail(404, 'الشعبة غير موجودة بجريدة الفصل الجاي');
  }),
  route('get', '/admin/gazette/sections/:sectionId/times', ADMIN, ({ params }) => {
    const t = state.ownTimes[params.sectionId];
    return t ? ok(clone(t)) : fail(404, 'الشعبة غير موجودة بجريدة الفصل الجاي');
  }),
  route('patch', '/admin/gazette/sections/:sectionId', ADMIN, ({ params, body }) => {
    const d = state.details[params.sectionId];
    if (!d) return fail(404, 'الشعبة غير موجودة بجريدة الفصل الجاي');
    const instructor = fdInstructor(body.instructorId);
    const room = fdRoom(body.roomId);
    if (!instructor) return fail(404, 'الدكتور غير موجود أو غير متاح بهاد الفصل');
    if (!room) return fail(404, 'القاعة غير موجودة');
    const slot = findSlot(d.section.course, body);
    if (typeof slot === 'string') return fail(400, slot);
    Object.assign(d.section, {
      instructorId: instructor.instructorId,
      instructorName: instructor.name,
      roomId: room.roomId,
      roomName: room.name,
      days: slot.days,
      daysLabel: slot.daysLabel,
      start: slot.start,
      end: slot.end,
    });
    state.ownTimes[params.sectionId].times = state.ownTimes[params.sectionId].times.map((t) => ({
      ...t,
      current: t.start === slot.start && t.daysLabel === slot.daysLabel,
    }));
    const row = rowOf(d);
    state.gazette.sections = state.gazette.sections.map((s) => (s.id === row.id ? row : s));
    const c = d.section.course;
    return ok({ message: `تم تعديل ${c.code} ${c.name} شعبة ${d.section.number}`, section: row });
  }),
  route('delete', '/admin/gazette/sections/:sectionId', ADMIN, ({ params }) => {
    const d = state.details[params.sectionId];
    if (!d) return fail(404, 'الشعبة غير موجودة بجريدة الفصل الجاي');
    delete state.details[params.sectionId];
    delete state.ownTimes[params.sectionId];
    state.gazette.sections = state.gazette.sections.filter((s) => s.id !== Number(params.sectionId));
    const c = d.section.course;
    return ok({ message: `تم حذف ${c.code} ${c.name} شعبة ${d.section.number}`, removedFromDrafts: d.section.inDrafts });
  }),

  // ---------------- admin: الإعلانات ----------------
  route('get', '/admin/announcements', ADMIN, () => ok(clone(state.announcements))),
  route('post', '/admin/announcements', ADMIN, ({ body }) => {
    if (typeof body.title !== 'string' || !body.title.trim()) return fail(400, 'العنوان مطلوب');
    if (typeof body.body !== 'string' || !body.body.trim()) return fail(400, 'تفاصيل الإعلان مطلوبة');
    const today = new Date().toISOString().slice(0, 10);
    const item = {
      id: Math.max(0, ...state.announcements.map((a) => a.id)) + 1,
      title: body.title.trim(),
      body: body.body.trim(),
      createdAt: today,
      isPinned: Boolean(body.isPinned),
      link: body.link || null,
      linkLabel: body.linkLabel || null,
      location: body.location || null,
      updatedAt: today,
    };
    state.announcements.unshift(item);
    return ok(clone(item), 201);
  }),
  route('patch', '/admin/announcements/:id', ADMIN, ({ params, body }) => {
    const item = state.announcements.find((a) => a.id === Number(params.id));
    if (!item) return fail(404, 'الإعلان غير موجود');
    if (typeof body.title !== 'string' || !body.title.trim()) return fail(400, 'العنوان مطلوب');
    if (typeof body.body !== 'string' || !body.body.trim()) return fail(400, 'تفاصيل الإعلان مطلوبة');
    Object.assign(item, {
      title: body.title.trim(),
      body: body.body.trim(),
      isPinned: body.isPinned === undefined ? item.isPinned : Boolean(body.isPinned),
      link: body.link || null,
      linkLabel: body.linkLabel || null,
      location: body.location || null,
      updatedAt: new Date().toISOString().slice(0, 10),
    });
    return ok(clone(item));
  }),
  route('delete', '/admin/announcements/:id', ADMIN, ({ params }) => {
    const item = state.announcements.find((a) => a.id === Number(params.id));
    if (!item) return fail(404, 'الإعلان غير موجود');
    state.announcements = state.announcements.filter((a) => a !== item);
    return ok(clone(item));
  }),

  // ---------------- admin: مركز التحكم ----------------
  route('get', '/admin/control-center', ADMIN, () => ok(clone(state.controlCenter))),
  route('patch', '/admin/instructors/:id/status', ADMIN, ({ params, body }) => {
    if (typeof body.isActive !== 'boolean') return fail(400, 'isActive لازم يكون true أو false');
    const inst = state.controlCenter.instructors.find((i) => i.id === Number(params.id));
    if (!inst) return fail(404, 'الدكتور غير موجود');
    inst.isActive = body.isActive;
    refreshInstructorWarnings(state.controlCenter);
    return ok({ message: `تم ${body.isActive ? 'تفعيل' : 'تعطيل'} حساب ${inst.name} بنجاح`, isActive: body.isActive });
  }),
  route('post', '/admin/semester/close', ADMIN, ({ url, body }) => {
    const dryRun = url.searchParams.get('dryRun') === 'true';
    if (!dryRun) {
      if (typeof body.password !== 'string' || !body.password) return fail(400, 'كلمة مرور الأدمن مطلوبة لإنهاء الفصل');
      if (body.password !== PASSWORD) return fail(403, 'كلمة المرور غير صحيحة');
    }
    const cc = state.controlCenter;
    const report = {
      dryRun,
      closedSemester: cc.semester.label,
      nextSemester: cc.semester.next,
      ...clone(cc.closeCheck.preview),
      ready: cc.readiness.ready,
      checks: cc.closeCheck.checks.map((c) => ({ ...c, errors: c.ok ? [] : [c.detail] })),
      errors: cc.closeCheck.checks.filter((c) => !c.ok).map((c) => c.detail),
    };
    // بالوهمي ما بننهي الفصل فعلياً: البيانات بتضل زي ما هي
    return ok(report, report.ready ? 200 : 400);
  }),

  // ---------------- admin: لوحة الشرف والامتحانات ----------------
  route('get', '/admin/honor-board', ADMIN, () => ok(clone(state.honor))),
  route('post', '/admin/honor-board/generate', ADMIN, () =>
    ok({ message: `تم فرز ${state.honor.total} طالب/ة مستوفين لشروط لوحة الشرف`, total: state.honor.total }),
  ),
  route('patch', '/admin/honor-board/publish', ADMIN, () => {
    state.honor.status = 'PUBLISHED';
    return ok({ message: 'تم نشر لوحة الشرف للطلاب' });
  }),
  route('patch', '/admin/honor-board/unpublish', ADMIN, () => {
    state.honor.status = 'DRAFT';
    return ok({ message: 'تم إلغاء نشر لوحة الشرف' });
  }),
  route('get', '/admin/exams', ADMIN, () => ok({ ...F('admin.exams'), status: state.examStatus })),
  route('patch', '/admin/exams/publish', ADMIN, () => {
    state.examStatus = 'PUBLISHED';
    return ok({ message: `تم اعتماد ونشر برنامج ${fixtures['admin.exams'].typeLabel}` });
  }),
  route('patch', '/admin/exams/unpublish', ADMIN, () => {
    state.examStatus = 'DRAFT';
    return ok({ message: `تم إلغاء نشر برنامج ${fixtures['admin.exams'].typeLabel}` });
  }),

  // ---------------- admin: توليد الجريدة بالـ AI (مقترح) ----------------
  route('get', '/admin/gazette/generate/latest', ADMIN, () =>
    ok({
      semester: clone(state.gazette.semester),
      gazetteStatus: state.gazette.status,
      precheck: aiPrecheck(),
      run: aiRun(),
    }),
  ),
  route('post', '/admin/gazette/generate', ADMIN, () => {
    if (aiRun()?.status === 'RUNNING') return fail(409, 'في إنشاء شغّال أصلاً، استنى يخلص');
    if (state.gazette.status === 'PUBLISHED') return fail(409, 'الجريدة منشورة: ألغِ النشر أول إذا بدك تعيد الإنشاء');
    const check = aiPrecheck();
    if (!check.ok) return fail(400, 'ما بنقدر نبلّش لسا', { issues: check.issues });
    localStorage.setItem('mock:ai', 'auto');
    state.ai.startedAt = new Date().toISOString();
    return ok({ message: 'بلّش إنشاء الجريدة', run: aiRun() }, 202);
  }),
  route('get', '/admin/college-rules', ADMIN, () => ok({ rules: clone(state.rules) })),
  route('patch', '/admin/college-rules', ADMIN, ({ body }) => {
    for (const k of ['minimumSectionFillPercent', 'minimumCourseFillPercent']) {
      if (body[k] !== undefined && !(Number.isInteger(body[k]) && body[k] >= 0 && body[k] <= 99)) {
        return fail(400, `${k} لازم يكون رقم صحيح من 0 لـ 99`);
      }
    }
    for (const k of ['extraOnlyAfterBaseFull', 'extraSharedEvenly', 'studentsMayMissCourses', 'sectionsMayHaveNoTeacher']) {
      if (body[k] !== undefined && typeof body[k] !== 'boolean') return fail(400, `${k} لازم يكون true أو false`);
    }
    Object.keys(state.rules).forEach((k) => {
      if (body[k] !== undefined) state.rules[k] = body[k];
    });
    return ok({ message: 'تم حفظ قواعد التوليد', rules: clone(state.rules) });
  }),
  route('get', '/admin/ai-limits/college', ADMIN, () => ok({ limits: clone(state.limits), machine: clone(aiData.machine) })),
  route('patch', '/admin/ai-limits/college', ADMIN, ({ body }) => {
    const m = aiData.machine;
    if (body.cores !== undefined && !(Number.isInteger(body.cores) && body.cores >= 1 && body.cores <= m.cores)) {
      return fail(400, `الأنوية لازم تكون من 1 لـ ${m.cores}`);
    }
    if (body.timeLimitMinutes !== undefined && !(body.timeLimitMinutes > 0 && body.timeLimitMinutes <= 1440)) {
      return fail(400, 'الوقت لازم يكون أكثر من 0 ولحد 1440 دقيقة');
    }
    if (body.cores !== undefined) state.limits.cores = body.cores;
    if (body.timeLimitMinutes !== undefined) state.limits.timeLimitMinutes = body.timeLimitMinutes;
    // على Windows الرام تلقائي: بنتجاهل ramMb
    if (m.ramConfigurable && body.ramMb !== undefined) state.limits.ramMb = body.ramMb;
    return ok({ message: 'تم حفظ موارد التشغيل', limits: clone(state.limits) });
  }),
  route('get', '/admin/course-offerings', ADMIN, () =>
    ok({
      semester: clone(state.gazette.semester),
      offeredCount: state.offerings.filter((c) => c.offered).length,
      total: state.offerings.length,
      courses: clone(state.offerings),
    }),
  ),
  route('patch', '/admin/course-offerings/:courseId', ADMIN, ({ params, body }) => {
    const c = state.offerings.find((x) => x.courseId === Number(params.courseId));
    if (!c) return fail(404, 'المادة مش من مواد الكلية');
    if (body.offered !== undefined && typeof body.offered !== 'boolean') return fail(400, 'offered لازم يكون true أو false');
    const ROOM_TYPES = ['CLASSROOM', 'LAB', 'BOTH', 'ONLINE', 'NO_ROOM'];
    if (body.roomType !== undefined && !ROOM_TYPES.includes(body.roomType)) {
      return fail(400, `roomType لازم يكون واحد من: ${ROOM_TYPES.join(', ')}`);
    }
    if (body.offered !== undefined) c.offered = body.offered;
    if (body.roomType !== undefined) c.roomType = body.roomType;
    return ok({ message: `تم تحديث ${c.code} ${c.name}`, course: clone(c) });
  }),

  // أي مسار ثاني على الباك: نفس رد الباك الحقيقي
  http.all(`${API}/*`, () => fail(404, 'المسار غير موجود')),
];
