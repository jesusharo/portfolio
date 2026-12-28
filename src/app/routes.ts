import { createElement } from "react";
import { createBrowserRouter, Navigate } from "react-router";
import Root from "./components/Root";
import HomeView from "./components/HomeView";
import ChatView from "./components/ChatView";
import ProjectsView from "./components/ProjectsView";
import ProjectDetailProjects from "./components/ProjectDetailProjects";
import ProjectDetailCases from "./components/ProjectDetailCases";
import ContactView from "./components/ContactView";
import AboutView from "./components/AboutView";
import NotFound from "./components/NotFound";
import ProjectReview from "./components/ProjectReview";

export const router = createBrowserRouter([
  {
    path: "/",
    Component: Root,
    children: [
      { index: true, Component: HomeView },
      { path: "agent", Component: ChatView },
      { path: "chat/:conversationId", Component: ChatView },
      { path: "projects", Component: ProjectsView },
      { path: "projects/:id", Component: ProjectDetailProjects },
      // Case studies live in the home launcher; keep old links working.
      { path: "cases", Component: () => createElement(Navigate, { to: "/", replace: true }) },
      { path: "cases/:id", Component: ProjectDetailCases },
      { path: "review/:token", Component: ProjectReview },
      { path: "contact", Component: ContactView },
      { path: "about", Component: AboutView },
      { path: "login-editor", Component: () => null },
      { path: "*", Component: NotFound },
    ],
  },
]);
