import { NavLink, Navigate, Route, Routes } from "react-router-dom";

import { ArticleReaderPage } from "./pages/article-reader-page";
import { ArticlesPage } from "./pages/articles-page";
import { DataPage } from "./pages/data-page";
import { HighlightsPage } from "./pages/highlights-page";
import { NewArticlePage } from "./pages/new-article-page";
import { ReadingCopyPage } from "./pages/reading-copy-page";
import { SettingsPage } from "./pages/settings-page";
import styles from "./app.module.css";

function Shell() {
  return (
    <div className={styles.app}>
      <header className={styles.header}>
        <NavLink className={styles.brand ?? ""} to="/articles">
          <span className={styles.brandMark}>AR</span>
          <span>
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
          <NavLink
            className={({ isActive }) =>
              isActive ? styles.activeLink : styles.navLink
            }
            to="/settings"
          >
            设置
          </NavLink>
        </nav>
      </header>
      <main className={styles.main}>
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
