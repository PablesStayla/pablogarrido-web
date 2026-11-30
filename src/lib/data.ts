/**
 * Capa de acceso a datos (PostgreSQL/Supabase; el SQLite previo quedó en el tag archivo/sqlite-pre-supabase).
 *
 * Punto de entrada estable re-exportado desde módulos por dominio en
 * `src/lib/data/*` para mantener archivos acotados y contratos compatibles.
 */

// Contenido estático (no administrado desde el panel)
export { specialities, stats, techStack } from "@/lib/content";

export {
  adminAllCertifications,
  adminAllEducation,
  adminAllExperience,
  adminAllLanguages,
  adminAllMessages,
  adminAllProjects,
  adminAllSkills,
  adminAuditLog,
  adminContentHistory,
  adminContentVersion,
  adminDashboardStats,
  adminDistinctAuditActions,
  adminGetSettings,
  adminGlobalSearch,
  adminListSuggestions,
  adminPendingSuggestionCount,
  adminRecentMessages,
  adminSessionEpoch,
  adminUnreadMessageCount,
  type ContentVersion,
  type GlobalSearchHit,
} from "@/lib/data/admin";

export {
  adminAllCourses,
  adminAllTemplates,
  adminCourseLessons,
  adminDraftCounts,
  adminGetCourse,
  type CourseRow,
  getCourseBySlug,
  getPublishedCourses,
  getPublishedTemplates,
  getPurchasableCourses,
  getPurchasableTemplates,
  type LessonRow,
  type TemplateRow,
} from "@/lib/data/catalog";

export {
  contentLastModified,
  getCertifications,
  getCertificationsFromDb,
  getEducation,
  getEducationFromDb,
  getExperience,
  getExperienceFromDb,
  getLanguages,
  getLanguagesFromDb,
  getProjectBySlug,
  getProjectBySlugFromDb,
  getProjects,
  getProjectsFromDb,
  getSettings,
  getSkills,
  getSkillsFromDb,
  type PublicEducation,
  type PublicExperience,
  type PublicProject,
  type SiteSettings,
} from "@/lib/data/public";

export {
  adminAllPurchases,
  adminGetPurchase,
  adminPurchaseStats,
  adminRecentPaymentEvents,
  getPurchaseByPublicToken,
  type PaymentEventRow,
  type PurchaseItemRow,
  type PurchaseRow,
  type PurchaseWithItems,
} from "@/lib/data/sales";

export {
  adminSeoAuditReport,
  adminSystemDiagnostics,
  type IntegrationStatus,
  type SystemDiagnostics,
  type TableCountStat,
} from "@/lib/data/system";

export { adminTrash, adminTrashCount, type TrashEntry } from "@/lib/data/trash";
