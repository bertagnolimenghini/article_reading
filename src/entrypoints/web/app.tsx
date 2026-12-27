import { Link, NavLink, Navigate, Route, Routes, useLocation } from "react-router-dom";

import { ArticleReaderPage } from "./pages/article-reader-page";
import { ArticlesPage } from "./pages/articles-page";
import { CalendarPage } from "./pages/calendar-page";
import { DataPage } from "./pages/data-page";
import { HighlightsPage } from "./pages/highlights-page";
import { NewArticlePage } from "./pages/new-article-page";
import { ReadingCopyPage } from "./pages/reading-copy-page";
import { ReviewPage } from "./pages/review-page";
import { SettingsPage } from "./pages/settings-page";
import styles from "./app.module.css";

function getFeatureInfo(pathname: string): { title: string; isHome: boolean } {
  if (pathname === "/" || pathname === "/articles") {
    return { title: "文章库", isHome: true };
  }
  if (pathname === "/articles/new") {
    return { title: "导入新文章", isHome: false };
  }
  if (pathname.startsWith("/articles/") && pathname.endsWith("/export")) {
    return { title: "导出 PDF", isHome: false };
  }
  if (pathname.startsWith("/articles/")) {
    return { title: "文章阅读", isHome: false };
  }
  if (pathname.startsWith("/review")) {
    return { title: "单词复习", isHome: false };
  }
  if (pathname.startsWith("/calendar")) {
    return { title: "打卡日历", isHome: false };
  }
  if (pathname.startsWith("/highlights")) {
    return { title: "高亮总览", isHome: false };
  }
  if (pathname.startsWith("/data")) {
    return { title: "数据备份", isHome: false };
  }
  if (pathname.startsWith("/settings")) {
    return { title: "设置", isHome: false };
  }
  return { title: "", isHome: false };
}

function Shell() {
  const location = useLocation();
  const { title: featureTitle, isHome } = getFeatureInfo(location.pathname);

  return (
    <div className={styles.app}>
      {isHome ? (
        <header className={styles.header}>
          <NavLink className={styles.brand ?? ""} to="/articles">
            <span className={styles.brandMark}>AR</span>
            <span className={styles.brandName}>
              <strong>Article Reading</strong>
            </span>
          </NavLink>
          <nav aria-label="主导航" className={styles.navigation}>
            <NavLink
              className={({ isActive }) =>
                isActive ? styles.activeLink : styles.navLink
              }
              to="/articles"
            >
              文章库
            </NavLink>
            <NavLink
              className={({ isActive }) =>
                isActive ? styles.activeLink : styles.navLink
              }
              to="/review"
            >
              单词复习
            </NavLink>
            <NavLink
              className={({ isActive }) =>
                isActive ? styles.activeLink : styles.navLink
              }
              to="/calendar"
            >
              打卡日历
            </NavLink>
            <NavLink
              className={({ isActive }) =>
                isActive ? styles.activeLink : styles.navLink
              }
              to="/highlights"
            >
              高亮总览
            </NavLink>
            <NavLink
              className={({ isActive }) =>
                isActive ? styles.activeLink : styles.navLink
              }
              to="/data"
            >
              数据备份
            </NavLink>
          </nav>
          <NavLink
            aria-label="设置"
            className={({ isActive }) =>
              isActive ? `${styles.settingsLink} ${styles.settingsLinkActive}` : styles.settingsLink
            }
            title="设置"
            to="/settings"
          >
            <svg aria-hidden="true" fill="none" height="18" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.75" viewBox="0 0 24 24" width="18" xmlns="http://www.w3.org/2000/svg">
              <path d="M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z" />
              <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z" />
            </svg>
            <span className={styles.settingsLabel}>设置</span>
          </NavLink>
        </header>
      ) : (
        <header className={`${styles.header} ${styles.featureHeader}`}>
          <div className={styles.featureHeaderLeft}>
            <Link
              aria-label="← 返回文章库"
              className={styles.exitButton}
              title="退出并返回文章库"
              to="/articles"
            >
              <svg aria-hidden="true" fill="none" height="15" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.4" viewBox="0 0 24 24" width="15" xmlns="http://www.w3.org/2000/svg">
                <path d="M19 12H5M12 19l-7-7 7-7" />
              </svg>
              <span>退出</span>
            </Link>
            <span aria-hidden="true" className={styles.featureDivider} />
            <span className={styles.featureTitleText}>{featureTitle}</span>
          </div>
          <div className={styles.featureHeaderRight}>
            <Link
              className={styles.homeLinkMini}
              title="文章库主页"
              to="/articles"
            >
              <span className={styles.brandMarkSmall}>AR</span>
            </Link>
          </div>
        </header>
      )}
      <main className={`${styles.main} ${!isHome ? (styles.mainImmersive ?? "") : ""}`}>
        <Routes>
          <Route element={<Navigate replace to="/articles" />} path="/" />
          <Route element={<ArticlesPage />} path="/articles" />
          <Route element={<NewArticlePage />} path="/articles/new" />
          <Route
            element={<ArticleReaderPage />}
            path="/articles/:articleId"
          />
          <Route
            element={<ReadingCopyPage />}
            path="/articles/:articleId/export"
          />
          <Route element={<ReviewPage />} path="/review" />
          <Route element={<CalendarPage />} path="/calendar" />
          <Route element={<HighlightsPage />} path="/highlights" />
          <Route element={<DataPage />} path="/data" />
          <Route element={<SettingsPage />} path="/settings" />
          <Route
            element={
              <section className="empty-state">
                <p className="eyebrow">404</p>
                <h1>没有找到这个页面</h1>
                <NavLink className="button button--primary" to="/articles">
                  返回文章库
                </NavLink>
              </section>
            }
            path="*"
          />
        </Routes>
      </main>
    </div>
  );
}

export function App() {
  return <Shell />;
}
