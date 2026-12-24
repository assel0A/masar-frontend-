import React, { useState, useMemo, useCallback } from 'react';
import Sidebar from '../components/Sidebar';
import { useApi } from '../hooks/useApi';
import {
  majorsTreesData,
  universityElectivesData,
  universityMandatoryData,
} from '../data/majorsTreesData';
import './StudyPlanTree.css';

// إزالة اللاحقة -E من أكواد المواد الاختيارية عند المطابقة مع الباك إند
const normalizeCourseCode = (id) =>
  id ? String(id).replace(/-E$/i, '').trim() : '';

// توحيد الكتابة العربية (الهمزات والتاء المربوطة والمسافات) لضمان دقة المطابقة
const normalizeArabic = (str) =>
  String(str || '')
    .trim()
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/\s+/g, ' ');

// مطابقة كود التخصص أو اسمه العربي القادم من الباك مع مفتاح majorsTreesData
const resolveMajorKey = (majorValue) => {
  if (!majorValue) return null;
  const raw = String(majorValue).trim();
  if (!raw) return null;

  const upper = raw.toUpperCase();
  if (majorsTreesData[upper]) return upper;

  // التحقق من وجود الاختصار ككلمة مستقلة (مثل CS أو (SE))
  const codeMatch = upper.match(/\b(CYBER|CIS|CS|SE|AI)\b/);
  if (codeMatch && majorsTreesData[codeMatch[1]]) return codeMatch[1];

  const norm = normalizeArabic(raw);

  // المطابقة بالاسم العربي (مع ترتيب يمنع تداخل "نظم المعلومات الحاسوبية" مع "علم الحاسوب")
  if (norm.includes('نظم المعلومات') || norm.includes('نظم معلومات')) return 'CIS';
  if (norm.includes('الامن السيبراني') || norm.includes('سيبراني') || norm.includes('الحوسبه السحابيه')) return 'CYBER';
  if (norm.includes('الذكاء الاصطناعي') || norm.includes('ذكاء اصطناعي') || norm.includes('علم البيانات')) return 'AI';
  if (norm.includes('هندسه البرمجيات') || norm.includes('برمجيات')) return 'SE';
  if (
    norm.includes('علم الحاسوب') ||
    norm.includes('علوم الحاسوب') ||
    norm === 'حاسوب' ||
    norm === 'الحاسوب'
  ) {
    return 'CS';
  }

  return null;
};

// تحويل حالة التسجيل الراجعة من الباك إند إلى حالات الشجرة
const mapBackendStatus = (backendStatus) => {
  switch (backendStatus) {
    case 'PASSED':
      return 'passed';
    case 'FAILED':
      return 'failed';
    case 'REGISTERED':
      return 'current';
    default:
      return null;
  }
};

const getTrackBoxTitle = (trackNode, index, activeMajor) => {
  if (index === 0 || trackNode.name.includes('برمجة')) {
    if (activeMajor === 'AI') return '🤖 مسار البرمجة وعلم البيانات والذكاء الاصطناعي والشبكات';
    if (activeMajor === 'CYBER') return '🛡️ مسار البرمجة والشبكات والأمن السيبراني والحوسبة السحابية';
    return '💻 مسار البرمجة والنظم والشبكات';
  }
  if (trackNode.name.includes('أساسيات')) {
    if (activeMajor === 'CYBER') return '🔐 مسار أساسيات تكنولوجيا المعلومات وأمن المعلومات ونظمها';
    if (activeMajor === 'CIS') return '🗄️ مسار نظم المعلومات وقواعد البيانات وهندسة البرمجيات';
    if (activeMajor === 'SE') return '⚙️ مسار هندسة البرمجيات وتحليل النظم وقواعد البيانات';
    return '🗄️ مسار أساسيات تكنولوجيا المعلومات وقواعد البيانات';
  }
  return `📚 مسار ${trackNode.name}`;
};

export default function StudyPlanTree() {
  const { data, loading, error, reload } = useApi('/student/study-plan');

  const [zoomLevel, setZoomLevel] = useState(1);
  const [selectedCourse, setSelectedCourse] = useState(null);
  const [modalTab, setModalTab] = useState('course'); // 'course' | 'lab'

  // حالة طيّ وإظهار كل مسار (Accordion)
  const [collapsedTracks, setCollapsedTracks] = useState({});

  // حالة نافذة متطلبات الجامعة الاختيارية
  const [showUniElectivesModal, setShowUniElectivesModal] = useState(false);
  const [electiveFilter, setElectiveFilter] = useState('all');

  // حالة نافذة متطلبات الجامعة الإجبارية
  const [showUniMandatoryModal, setShowUniMandatoryModal] = useState(false);
  const [mandatoryFilter, setMandatoryFilter] = useState('all');

  // تحديد التخصص والشجرة تلقائياً من تخصص الطالب المسجّل دخول
  const activeMajor = useMemo(() => resolveMajorKey(data?.major), [data?.major]);
  const currentPlan = activeMajor ? majorsTreesData[activeMajor] : null;

  const backendCourses = useMemo(
    () => (data?.courses && typeof data.courses === 'object' ? data.courses : {}),
    [data]
  );

  const totalCompletedHours = Number(data?.completedHours ?? 0);

  // جلب سجل المادة من الباك إند مع مراعاة إزالة -E
  const getCourseRecord = useCallback(
    (id) => {
      if (!id) return null;
      const cleanId = normalizeCourseCode(id);
      return backendCourses[cleanId] || backendCourses[id] || null;
    },
    [backendCourses]
  );

  const getRawStatus = useCallback(
    (id) => mapBackendStatus(getCourseRecord(id)?.status),
    [getCourseRecord]
  );

  // التحقق من تحقق متطلب واحد (مادة عادية أو شرط 90 ساعة)
  const isPrerequisiteSatisfied = useCallback(
    (reqId) => {
      if (reqId === '90_HOURS') {
        return totalCompletedHours >= 90;
      }
      return getRawStatus(reqId) === 'passed';
    },
    [getRawStatus, totalCompletedHours]
  );

  const toggleTrackCollapse = (trackKey) => {
    setCollapsedTracks((prev) => ({
      ...prev,
      [trackKey]: !prev[trackKey],
    }));
  };

  const getUniCourseStatus = (course) => {
    const raw = getRawStatus(course.id);
    if (raw === 'passed' || raw === 'failed' || raw === 'current') return raw;
    if (course.prereq && !isPrerequisiteSatisfied(course.prereq)) return 'locked';
    return 'available';
  };

  const renderUniStatusBadge = (status) => {
    switch (status) {
      case 'passed':
        return <span className="el-status-badge passed">ناجح </span>;
      case 'failed':
        return <span className="el-status-badge failed">راسب </span>;
      case 'current':
        return <span className="el-status-badge current">حالي </span>;
      case 'available':
        return <span className="el-status-badge available">متاحة </span>;
      default:
        return <span className="el-status-badge locked">مغلقة </span>;
    }
  };

  // حساب ساعات الاختياري جامعة المنجزة من الباك إند
  const electiveStats = useMemo(() => {
    let passedHours = 0;
    let passedCount = 0;
    universityElectivesData.packages.forEach((pkg) => {
      pkg.courses.forEach((c) => {
        if (getRawStatus(c.id) === 'passed') {
          passedHours += c.hours || 0;
          passedCount += 1;
        }
      });
    });
    return {
      passedHours,
      passedCount,
      remainingHours: Math.max(0, universityElectivesData.requiredHours - passedHours),
    };
  }, [getRawStatus]);

  // حساب ساعات الإجباري جامعة المنجزة من الباك إند
  const mandatoryStats = useMemo(() => {
    let passedHours = 0;
    let passedCount = 0;
    universityMandatoryData.courses.forEach((c) => {
      if (getRawStatus(c.id) === 'passed') {
        passedHours += c.hours || 0;
        passedCount += 1;
      }
    });
    return {
      passedHours,
      passedCount,
      remainingHours: Math.max(0, universityMandatoryData.requiredHours - passedHours),
    };
  }, [getRawStatus]);

  // خريطة أسماء المواد والمختبرات لعرض أسماء المتطلبات السابقة في النافذة
  const nodeNameMap = useMemo(() => {
    if (!currentPlan?.root) return {};
    const nameMap = {};
    const traverse = (node) => {
      if (!node.isRoot) {
        const displayName = `${node.name} (${normalizeCourseCode(node.id)})`;
        nameMap[node.id] = displayName;
        nameMap[normalizeCourseCode(node.id)] = displayName;

        if (node.lab) {
          const labDisplayName = `${node.lab.name} (${normalizeCourseCode(node.lab.id)})`;
          nameMap[node.lab.id] = labDisplayName;
          nameMap[normalizeCourseCode(node.lab.id)] = labDisplayName;
        }
      }
      if (node.children) {
        node.children.forEach(traverse);
      }
    };

    traverse(currentPlan.root);
    return nameMap;
  }, [currentPlan]);

  // استخراج المسارات والمواد المستقلة
  const { trackBoxes, standaloneNodes } = useMemo(() => {
    const topChildren = currentPlan?.root?.children || [];
    return {
      trackBoxes: topChildren.filter((n) => n.children && n.children.length > 0),
      standaloneNodes: topChildren.filter((n) => !n.children || n.children.length === 0),
    };
  }, [currentPlan]);

  // تجميع مسارات الرياضيات (الرياضيات المتقطعة + التفاضل والتكامل) في صندوق واحد جنباً إلى جنب
  const groupedTrackBoxes = useMemo(() => {
    if (!activeMajor || trackBoxes.length === 0) return [];
    const groups = [];
    const groupIndexMap = new Map();

    trackBoxes.forEach((node, idx) => {
      const isMathTrack = ['0612102', '0302106'].includes(normalizeCourseCode(node.id));
      const groupKey = isMathTrack ? 'MATH_TRACKS' : `SINGLE_${node.id}`;
      const groupTitle = isMathTrack
        ? '📐 مسار الرياضيات والاحتسابية والإحصاء'
        : getTrackBoxTitle(node, idx, activeMajor);

      if (groupIndexMap.has(groupKey)) {
        groups[groupIndexMap.get(groupKey)].nodes.push(node);
      } else {
        groupIndexMap.set(groupKey, groups.length);
        groups.push({
          key: `${activeMajor}_${groupKey}`,
          title: groupTitle,
          nodes: [node],
        });
      }
    });

    return groups;
  }, [trackBoxes, activeMajor]);

  // تحديد الحالة النهائية للمساق بناءً على بيانات الباك ومتطلباته السابقة
  const getComputedStatus = (node) => {
    if (node.isRoot) return 'root';
    const raw = getRawStatus(node.id);
    if (raw === 'passed' || raw === 'failed' || raw === 'current') return raw;

    const prereqs = node.prerequisites || [];
    const allPrereqsMet = prereqs.every((reqId) => isPrerequisiteSatisfied(reqId));
    return allPrereqsMet ? 'available' : 'locked';
  };

  // تحديد الحالة النهائية للمختبر المرافق (تظهر بالألوان على شارة + مختبر)
  const getLabComputedStatus = (node, theoryComputedStatus) => {
    if (!node.lab && !node.hasLab) return null;
    if (!node.lab) return theoryComputedStatus;

    const raw = getRawStatus(node.lab.id);
    if (raw === 'passed' || raw === 'failed' || raw === 'current') return raw;

    // استبعاد المادة النظرية نفسها من متطلبات المختبر إذا كان المختبر يقبل التزامن معها
    const isCoreq = node.lab.coreqWithTheory !== false;
    const cleanNodeId = normalizeCourseCode(node.id);
    const labPrereqs = (node.lab.prerequisites || []).filter(
      (reqId) => !(isCoreq && normalizeCourseCode(reqId) === cleanNodeId)
    );
    const allLabPrereqsPassed = labPrereqs.every((reqId) =>
      isPrerequisiteSatisfied(reqId)
    );

    if (isCoreq) {
      const theoryReady = ['passed', 'current', 'available'].includes(theoryComputedStatus);
      return allLabPrereqsPassed && theoryReady ? 'available' : 'locked';
    }

    return allLabPrereqsPassed ? 'available' : 'locked';
  };

  const getStatusLabel = (status) => {
    switch (status) {
      case 'passed':
        return 'ناجح بالمادة (مكتملة) ✅';
      case 'failed':
        return 'راسب بالمادة (متاحة للإعادة) ❌';
      case 'current':
        return 'مسجلة في الفصل الحالي ⏳';
      case 'available':
        return 'متاحة للتنزيل للفصل القادم 🔵';
      default:
        return 'مغلقة (يرجى إنجاز المتطلب السابق أولاً) 🔒';
    }
  };

  // فتح نافذة التفاصيل
  const handleOpenCourseModal = (node, computedStatus, labComputedStatus, initialFocus = 'course') => {
    setSelectedCourse({
      ...node,
      computedStatus,
      labComputedStatus,
    });
    setModalTab(initialFocus);
  };

  // مكون بطاقة المادة الواحدة مع توضيح ساعة المختبر داخل زره الخاص
  const renderCourseCard = (node, extraClass = '') => {
    const computedStatus = getComputedStatus(node);
    const hasLab = Boolean(node.lab || node.hasLab);
    const labHours = node.lab?.hours || 1;
    const labComputedStatus = hasLab ? getLabComputedStatus(node, computedStatus) : null;

    return (
      <div
        className={`org-course-card status-${computedStatus} ${node.isLabNode ? 'is-standalone-lab' : ''} ${extraClass}`}
        onClick={() => handleOpenCourseModal(node, computedStatus, labComputedStatus, 'course')}
        title="انقر لعرض تفاصيل المادة ومتطلباتها"
      >
        <span
          className={`course-type-dot ${node.type}`}
          title={node.type === 'mandatory' ? 'متطلب إجباري' : 'متطلب اختياري'}
        ></span>

        <div className="org-card-top">
          <span className="org-course-code">{normalizeCourseCode(node.id)}</span>
          <span
            className="org-course-hrs"
            title={
              hasLab
                ? `${node.hours} ساعات معتمدة (نظري)`
                : `${node.hours} ساعات معتمدة`
            }
          >
            {node.hours} س
          </span>
        </div>

        <div className="org-course-title">{node.name}</div>

        {hasLab && labComputedStatus && (
          <button
            type="button"
            className={`org-lab-pill lab-status-${labComputedStatus}`}
            onClick={(e) => {
              e.stopPropagation();
              handleOpenCourseModal(node, computedStatus, labComputedStatus, 'lab');
            }}
            title={
              node.lab
                ? `${node.lab.name} (${node.lab.id}) — ${labHours} ساعة معتمدة`
                : `مختبر ${node.name} — ${labHours} ساعة معتمدة`
            }
          >
            + مختبر ({labHours} س)
          </button>
        )}
      </div>
    );
  };

  // رسم عمود مكدّس للمواد النهائية (2 أو 3 مواد)
  const renderLeafStack = (leaves) => (
    <div className="org-leaf-stack-1col">
      {leaves.map((leaf, idx) => (
        <React.Fragment key={leaf.id}>
          {idx > 0 && <div className="leaf-stack-stem"></div>}
          {renderCourseCard(leaf)}
        </React.Fragment>
      ))}
    </div>
  );

  // مكون رسم الشجرة الهرمية المتوازنة داخل كل صندوق مسار
  const renderCompactSubTree = (node) => {
    const children = node.children || [];
    const hasChildren = children.length > 0;

    if (!hasChildren) {
      return (
        <div key={node.id} className="org-node-wrapper">
          {renderCourseCard(node)}
        </div>
      );
    }

    const branchChildren = children.filter((c) => c.children && c.children.length > 0);
    const leafChildren = children.filter((c) => !c.children || c.children.length === 0);

    if (branchChildren.length === 0 && leafChildren.length >= 4) {
      return (
        <div key={node.id} className="org-node-wrapper">
          {renderCourseCard(node)}
          <div className="org-leaf-grid-2col">
            {leafChildren.map((leaf) => (
              <div key={leaf.id} className="org-leaf-grid-item">
                {renderCourseCard(leaf)}
              </div>
            ))}
          </div>
        </div>
      );
    }

    if (branchChildren.length === 0 && leafChildren.length >= 2) {
      return (
        <div key={node.id} className="org-node-wrapper">
          {renderCourseCard(node)}
          <div className="org-leaf-stack-wrapper">
            {renderLeafStack(leafChildren)}
          </div>
        </div>
      );
    }

    return (
      <div key={node.id} className="org-node-wrapper">
        {renderCourseCard(node)}

        <div className="org-children-row">
          {branchChildren.map((child) => renderCompactSubTree(child))}

          {leafChildren.length === 1 && renderCompactSubTree(leafChildren[0])}

          {leafChildren.length >= 2 && (
            <div className="org-node-wrapper">
              {renderLeafStack(leafChildren)}
            </div>
          )}
        </div>
      </div>
    );
  };

  const renderChevronIcon = (isCollapsed) => (
    <span
      className={`track-chevron-badge ${isCollapsed ? 'is-collapsed' : ''}`}
      title={isCollapsed ? 'إظهار مواد المسار' : 'إخفاء مواد المسار'}
    >
      <svg
        width="16"
        height="16"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <polyline points="18 15 12 9 6 15" />
      </svg>
    </span>
  );

  const formatPrereqList = (ids = []) => {
    if (!ids.length) return 'لا يوجد متطلب سابق';
    return ids
      .map((id) => {
        if (id === '90_HOURS') {
          return `إنجاز 90 ساعة معتمدة (المنجز حالياً: ${totalCompletedHours} ساعة)`;
        }
        return nodeNameMap[id] || nodeNameMap[normalizeCourseCode(id)] || id;
      })
      .join(' ، ');
  };

  return (
    <div className="dashboard-layout">
      <Sidebar userRole="student" />

      <main className="main-content-area">
        <div className="interactive-tree-page">

          {loading ? (
            <div className="tree-top-header" style={{ justifyContent: 'center', padding: '40px' }}>
              <p>جاري تحميل تقدمك في الخطة الدراسية...</p>
            </div>
          ) : error ? (
            <div
              className="tree-top-header"
              style={{ flexDirection: 'column', alignItems: 'center', gap: '14px', padding: '40px' }}
            >
              <p style={{ color: '#b91c1c', fontWeight: 600 }}>{error}</p>
              <button
                type="button"
                className="uni-mandatory-btn"
                onClick={reload}
              >
                إعادة المحاولة
              </button>
            </div>
          ) : !currentPlan ? (
            <div
              className="tree-top-header"
              style={{ flexDirection: 'column', alignItems: 'center', gap: '14px', padding: '40px' }}
            >
              <p style={{ color: '#b91c1c', fontWeight: 600 }}>
                تعذّر تحديد شجرة التخصص{data?.major ? ` (${data.major})` : ''}. تأكد من إرسال التخصص من الباك ومطابقته مع خطط المنصة.
              </p>
              <button
                type="button"
                className="uni-mandatory-btn"
                onClick={reload}
              >
                إعادة المحاولة
              </button>
            </div>
          ) : (
            <>
              {/* الترويسة العلوية وأدوات التحكم */}
              <div className="tree-top-header">
                <div>
                  <h1 className="admin-page-title"> {currentPlan.title}</h1>
                  <p className="admin-page-subtitle">
                    تصفح مسارات خطتك الدراسية للأسفل؛ المواد وشارات (+ مختبر) تتلون حسب حالتك الأكاديمية
                  </p>
                </div>

                <div className="tree-controls-group">
                  <button
                    type="button"
                    className="uni-mandatory-btn"
                    onClick={() => setShowUniMandatoryModal(true)}
                  >
                    <span> إجباري جامعة</span>
                    <span className="electives-progress-chip">
                      {mandatoryStats.passedHours} / {universityMandatoryData.requiredHours} س
                    </span>
                  </button>

                  <button
                    type="button"
                    className="uni-electives-btn"
                    onClick={() => setShowUniElectivesModal(true)}
                  >
                    <span> اختياري جامعة</span>
                    <span className="electives-progress-chip">
                      {electiveStats.passedHours} / {universityElectivesData.requiredHours} س
                    </span>
                  </button>

                  <div className="zoom-buttons-box">
                    <button
                      type="button"
                      onClick={() => setZoomLevel((z) => Math.max(0.75, +(z - 0.05).toFixed(2)))}
                    >
                      ➖
                    </button>
                    <span>{Math.round(zoomLevel * 100)}%</span>
                    <button
                      type="button"
                      onClick={() => setZoomLevel((z) => Math.min(1.15, +(z + 0.05).toFixed(2)))}
                    >
                      ➕
                    </button>
                    <button
                      type="button"
                      onClick={() => setZoomLevel(1)}
                      title="إعادة ضبط الحجم"
                    >
                      ↺
                    </button>
                  </div>
                </div>
              </div>

              {/* شريط مفتاح الألوان والدلالات (Legend) */}
              <div className="tree-legend-bar">
                <div className="legend-statuses">
                  <span className="legend-pill"><i className="dot passed"></i> ناجح بها</span>
                  <span className="legend-pill"><i className="dot failed"></i> راسب بها</span>
                  <span className="legend-pill"><i className="dot current"></i> الفصل الحالي</span>
                  <span className="legend-pill"><i className="dot available"></i> متاحة للتنزيل</span>
                  <span className="legend-pill"><i className="dot locked"></i> مغلقة (بانتظار متطلب)</span>
                </div>

                <div className="legend-meta">
                  <span><i className="meta-dot mandatory"></i> متطلب إجباري</span>
                  <span><i className="meta-dot elective"></i> متطلب اختياري</span>
                  <span className="meta-lab-sample">+ مختبر (يتلون حسب الحالة)</span>
                </div>
              </div>

              {/* لوحة المسارات المتتالية عمودياً */}
              <div className="vertical-stacked-board">
                <div
                  className="stacked-board-canvas"
                  style={{ transform: `scale(${zoomLevel})`, transformOrigin: 'top center' }}
                >
                  <div className="board-plan-banner">
                    <span>🏛️ {currentPlan.root.name}</span>
                  </div>

                  <div className="stacked-tracks-column">
                    {groupedTrackBoxes.map((group) => {
                      const isCollapsed = Boolean(collapsedTracks[group.key]);
                      const isMultiTree = group.nodes.length > 1;

                      return (
                        <div
                          key={group.key}
                          className={`track-section-box ${isCollapsed ? 'is-collapsed' : ''}`}
                        >
                          <div
                            className="track-section-label track-accordion-bar"
                            onClick={() => toggleTrackCollapse(group.key)}
                            role="button"
                            tabIndex={0}
                            aria-expanded={!isCollapsed}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                toggleTrackCollapse(group.key);
                              }
                            }}
                          >
                            <span>{group.title}</span>
                            {renderChevronIcon(isCollapsed)}
                          </div>

                          {!isCollapsed && (
                            <div className={isMultiTree ? 'track-trees-multi-row' : 'track-tree-center'}>
                              {group.nodes.map((trackNode, tIdx) => (
                                <React.Fragment key={trackNode.id}>
                                  {tIdx > 0 && <div className="track-subtrees-divider" />}
                                  <div className="track-tree-branch">
                                    {renderCompactSubTree(trackNode)}
                                  </div>
                                </React.Fragment>
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    })}

                    {standaloneNodes.length > 0 && (() => {
                      const standaloneKey = `${activeMajor}_standalone`;
                      const isStandaloneCollapsed = Boolean(collapsedTracks[standaloneKey]);

                      return (
                        <div
                          className={`track-section-box standalone-pillar ${
                            isStandaloneCollapsed ? 'is-collapsed' : ''
                          }`}
                        >
                          <div
                            className="track-section-label track-accordion-bar"
                            onClick={() => toggleTrackCollapse(standaloneKey)}
                            role="button"
                            tabIndex={0}
                            aria-expanded={!isStandaloneCollapsed}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                toggleTrackCollapse(standaloneKey);
                              }
                            }}
                          >
                            <span>🎓 متطلبات الكلية المساندة والتدريب الميداني ومشروع التخرج</span>
                            {renderChevronIcon(isStandaloneCollapsed)}
                          </div>

                          {!isStandaloneCollapsed && (
                            <div className="standalone-cards-grid">
                              {standaloneNodes.map((node) => renderCourseCard(node, 'standalone-card'))}
                            </div>
                          )}
                        </div>
                      );
                    })()}
                  </div>
                </div>
              </div>

              {/* ملاحظات الخطة أسفل الشجرة */}
              <div className="tree-footer-notes">
                {(currentPlan.notes || []).map((note, idx) => (
                  <span key={idx}>📌 {note}</span>
                ))}
              </div>

              {/* النافذة المنبثقة 1: تفاصيل المادة والمختبر */}
              {selectedCourse && (() => {
                const hasLabInfo = Boolean(selectedCourse.lab || selectedCourse.hasLab);
                const activeIsLab = hasLabInfo && modalTab === 'lab';
                const activeRecord = activeIsLab
                  ? selectedCourse.lab?.id
                    ? getCourseRecord(selectedCourse.lab.id)
                    : null
                  : getCourseRecord(selectedCourse.id);
                const hasGrade =
                  activeRecord && activeRecord.grade !== null && activeRecord.grade !== undefined;

                return (
                  <div className="tree-modal-overlay" onClick={() => setSelectedCourse(null)}>
                    <div className="tree-modal-box" onClick={(e) => e.stopPropagation()}>
                      <div className="tree-modal-header">
                        <div>
                          <span className="modal-course-code">
                            {activeIsLab
                              ? selectedCourse.lab?.id || `${normalizeCourseCode(selectedCourse.id)} (مختبر)`
                              : normalizeCourseCode(selectedCourse.id)}
                          </span>
                          <h3>
                            {activeIsLab
                              ? selectedCourse.lab?.name || `مختبر ${selectedCourse.name}`
                              : selectedCourse.name}
                          </h3>
                        </div>
                        <button
                          type="button"
                          className="modal-close-x"
                          onClick={() => setSelectedCourse(null)}
                        >
                          ✕
                        </button>
                      </div>

                      {/* تبويب التبديل بين المساق النظري والمختبر العملي */}
                      {hasLabInfo && (
                        <div className="modal-course-lab-tabs">
                          <button
                            type="button"
                            className={`modal-subtab-btn ${modalTab === 'course' ? 'active' : ''}`}
                            onClick={() => setModalTab('course')}
                          >
                            📘 المساق النظري ({normalizeCourseCode(selectedCourse.id)})
                          </button>
                          <button
                            type="button"
                            className={`modal-subtab-btn ${modalTab === 'lab' ? 'active' : ''}`}
                            onClick={() => setModalTab('lab')}
                          >
                            🧪 المختبر العملي ({selectedCourse.lab?.id || '1 س'})
                          </button>
                        </div>
                      )}

                      {!activeIsLab ? (
                        <div className="tree-modal-body">
                          <div className="detail-row">
                            <span>الحالة الأكاديمية:</span>
                            <strong>{getStatusLabel(selectedCourse.computedStatus)}</strong>
                          </div>
                          {hasGrade && (
                            <div className="detail-row">
                              <span>العلامة:</span>
                              <strong>{activeRecord.grade}</strong>
                            </div>
                          )}
                          <div className="detail-row">
                            <span>الساعات المعتمدة:</span>
                            <strong>
                              {selectedCourse.hours} {selectedCourse.hours === 1 ? 'ساعة معتمدة' : 'ساعات'}
                            </strong>
                          </div>
                          <div className="detail-row">
                            <span>تصنيف المادة:</span>
                            <strong>
                              {selectedCourse.isLabNode
                                ? 'مختبر تخصص عملي إجباري'
                                : selectedCourse.type === 'mandatory'
                                ? 'متطلب تخصص إجباري'
                                : 'متطلب تخصص اختياري'}
                            </strong>
                          </div>
                          <div className="detail-row">
                            <span>المتطلب السابق:</span>
                            <strong>{formatPrereqList(selectedCourse.prerequisites)}</strong>
                          </div>
                          <div className="detail-row" style={{ borderBottom: 'none' }}>
                            <span>المختبرات والمواد التي تفتحها هذه المادة:</span>
                            <strong>
                              {selectedCourse.children?.length > 0
                                ? selectedCourse.children
                                    .map((c) => `${c.name} (${normalizeCourseCode(c.id)})`)
                                    .join(' ، ')
                                : 'لا يوجد (مادة نهائية بالمسار)'}
                            </strong>
                          </div>
                        </div>
                      ) : (
                        <div className="tree-modal-body">
                          <div className="detail-row">
                            <span>الحالة الأكاديمية للمختبر:</span>
                            <strong>{getStatusLabel(selectedCourse.labComputedStatus)}</strong>
                          </div>
                          {hasGrade && (
                            <div className="detail-row">
                              <span>العلامة:</span>
                              <strong>{activeRecord.grade}</strong>
                            </div>
                          )}
                          <div className="detail-row">
                            <span>الساعات المعتمدة (عملي):</span>
                            <strong>{selectedCourse.lab?.hours || 1} ساعة معتمدة</strong>
                          </div>
                          <div className="detail-row">
                            <span>متطلب المختبر السابق:</span>
                            <strong>
                              {selectedCourse.lab?.prerequisites?.length
                                ? formatPrereqList(selectedCourse.lab.prerequisites)
                                : 'لا يوجد مختبر سابق'}
                            </strong>
                          </div>
                          <div className="detail-row">
                            <span>المساق النظري المرتبط:</span>
                            <strong>
                              {selectedCourse.name} ({normalizeCourseCode(selectedCourse.id)})
                              {selectedCourse.lab?.coreqWithTheory !== false ? ' • يقبل التزامن (*)' : ''}
                            </strong>
                          </div>
                          <div className="detail-row" style={{ borderBottom: 'none' }}>
                            <span>المختبرات والمواد التي يفتحها هذا المختبر:</span>
                            <strong>
                              {selectedCourse.lab?.unlocks?.length > 0
                                ? selectedCourse.lab.unlocks.join(' ، ')
                                : 'لا يوجد (مختبر نهائي بالمسار)'}
                            </strong>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })()}

              {/* النافذة المنبثقة 2: متطلبات الجامعة الإجبارية */}
              {showUniMandatoryModal && (
                <div className="tree-modal-overlay" onClick={() => setShowUniMandatoryModal(false)}>
                  <div className="tree-modal-box electives-modal-wide" onClick={(e) => e.stopPropagation()}>
                    <div className="tree-modal-header">
                      <div>
                        <span className="modal-course-code">متطلبات الجامعة الإجبارية</span>
                        <h3> سجل ومواد الإجباري جامعة ({universityMandatoryData.requiredHours} ساعة معتمدة)</h3>
                      </div>
                      <button
                        type="button"
                        className="modal-close-x"
                        onClick={() => setShowUniMandatoryModal(false)}
                      >
                        ✕
                      </button>
                    </div>

                    <div className="electives-summary-strip">
                      <div className="el-stat-item passed">
                        <span>الساعات المنجزة</span>
                        <strong>{mandatoryStats.passedHours} ساعات ({mandatoryStats.passedCount} مواد) </strong>
                      </div>
                      <div className="el-stat-item remaining">
                        <span>الساعات المتبقية للتخرج</span>
                        <strong>
                          {mandatoryStats.remainingHours > 0
                            ? `${mandatoryStats.remainingHours} ساعات`
                            : 'مكتمل بالكامل ✅'}
                        </strong>
                      </div>
                    </div>

                    <div className="electives-filter-tabs">
                      <button
                        type="button"
                        className={mandatoryFilter === 'all' ? 'active' : ''}
                        onClick={() => setMandatoryFilter('all')}
                      >
                        الكل ({universityMandatoryData.courses.length})
                      </button>
                      <button
                        type="button"
                        className={mandatoryFilter === 'passed' ? 'active' : ''}
                        onClick={() => setMandatoryFilter('passed')}
                      >
                        ناجح
                      </button>
                      <button
                        type="button"
                        className={mandatoryFilter === 'available' ? 'active' : ''}
                        onClick={() => setMandatoryFilter('available')}
                      >
                        متاحة
                      </button>
                      <button
                        type="button"
                        className={mandatoryFilter === 'current' ? 'active' : ''}
                        onClick={() => setMandatoryFilter('current')}
                      >
                        حالي
                      </button>
                      <button
                        type="button"
                        className={mandatoryFilter === 'failed' ? 'active' : ''}
                        onClick={() => setMandatoryFilter('failed')}
                      >
                        راسب
                      </button>
                    </div>

                    <div className="electives-packages-scroll">
                      <div className="elective-package-group">
                        <h4 className="package-group-title">
                          📌 مواد متطلبات الجامعة الإجبارية ({universityMandatoryData.courses.length} مواد)
                        </h4>
                        <div className="elective-courses-list">
                          {universityMandatoryData.courses
                            .filter((c) => {
                              const st = getUniCourseStatus(c);
                              return mandatoryFilter === 'all' || st === mandatoryFilter;
                            })
                            .map((course) => {
                              const computedStatus = getUniCourseStatus(course);
                              return (
                                <div
                                  key={course.id}
                                  className={`elective-course-row is-${computedStatus}`}
                                >
                                  <div className="el-course-main">
                                    <span className="el-course-code">{course.id}</span>
                                    <strong>{course.name}</strong>
                                  </div>

                                  <div className="el-course-meta">
                                    <span className="el-hours">{course.hours} ساعات</span>
                                    {renderUniStatusBadge(computedStatus)}
                                  </div>
                                </div>
                              );
                            })}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* النافذة المنبثقة 3: متطلبات الجامعة الاختيارية */}
              {showUniElectivesModal && (
                <div className="tree-modal-overlay" onClick={() => setShowUniElectivesModal(false)}>
                  <div className="tree-modal-box electives-modal-wide" onClick={(e) => e.stopPropagation()}>
                    <div className="tree-modal-header">
                      <div>
                        <span className="modal-course-code">متطلبات الجامعة الاختيارية</span>
                        <h3> سجل ومواد الاختياري جامعة ({universityElectivesData.requiredHours} ساعات معتمدة)</h3>
                      </div>
                      <button
                        type="button"
                        className="modal-close-x"
                        onClick={() => setShowUniElectivesModal(false)}
                      >
                        ✕
                      </button>
                    </div>

                    <div className="electives-summary-strip">
                      <div className="el-stat-item passed">
                        <span>الساعات المنجزة</span>
                        <strong>{electiveStats.passedHours} ساعات ({electiveStats.passedCount} مواد) </strong>
                      </div>
                      <div className="el-stat-item remaining">
                        <span>الساعات المتبقية للتخرج</span>
                        <strong>
                          {electiveStats.remainingHours > 0
                            ? electiveStats.remainingHours === 3
                              ? '3 ساعات (مادة واحدة)'
                              : `${electiveStats.remainingHours} ساعات`
                            : 'مكتمل بالكامل ✅'}
                        </strong>
                      </div>
                    </div>

                    <div className="electives-filter-tabs">
                      <button
                        type="button"
                        className={electiveFilter === 'all' ? 'active' : ''}
                        onClick={() => setElectiveFilter('all')}
                      >
                        الكل
                      </button>
                      <button
                        type="button"
                        className={electiveFilter === 'passed' ? 'active' : ''}
                        onClick={() => setElectiveFilter('passed')}
                      >
                        ناجح
                      </button>
                      <button
                        type="button"
                        className={electiveFilter === 'available' ? 'active' : ''}
                        onClick={() => setElectiveFilter('available')}
                      >
                        متاحة
                      </button>
                      <button
                        type="button"
                        className={electiveFilter === 'current' ? 'active' : ''}
                        onClick={() => setElectiveFilter('current')}
                      >
                        حالي
                      </button>
                      <button
                        type="button"
                        className={electiveFilter === 'failed' ? 'active' : ''}
                        onClick={() => setElectiveFilter('failed')}
                      >
                        راسب
                      </button>
                    </div>

                    <div className="electives-packages-scroll">
                      {universityElectivesData.packages.map((pkg, idx) => {
                        const filteredCourses = pkg.courses.filter((c) => {
                          const st = getUniCourseStatus(c);
                          return electiveFilter === 'all' || st === electiveFilter;
                        });

                        if (filteredCourses.length === 0) return null;

                        return (
                          <div key={idx} className="elective-package-group">
                            <h4 className="package-group-title">📌 {pkg.packageName}</h4>
                            <div className="elective-courses-list">
                              {filteredCourses.map((course) => {
                                const computedStatus = getUniCourseStatus(course);
                                return (
                                  <div
                                    key={course.id}
                                    className={`elective-course-row is-${computedStatus}`}
                                  >
                                    <div className="el-course-main">
                                      <span className="el-course-code">{course.id}</span>
                                      <strong>{course.name}</strong>
                                      {course.prereq && (
                                        <small className="el-prereq-tag">متطلب: {course.prereq}</small>
                                      )}
                                    </div>

                                    <div className="el-course-meta">
                                      <span className="el-hours">{course.hours} ساعات</span>
                                      {renderUniStatusBadge(computedStatus)}
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}
            </>
          )}

        </div>
      </main>
    </div>
  );
}