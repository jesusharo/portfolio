import { createElement } from "react";
import { createBrowserRouter, Navigate } from "react-router";
import Root from "./components/Root";
import HomeView from "./components/HomeView";
import ChatView from "./components/ChatView";
import ProjectDetailProjects from "./components/ProjectDetailProjects";
import ProjectDetailCases from "./components/ProjectDetailCases";
import ContactView from "./components/ContactView";
import AboutView from "./components/AboutView";
import GameView from "./components/game/GameView";
import NotFound from "./components/NotFound";
import ProjectReview from "./components/ProjectReview";

const ToHome = () => createElement(Navigate, { to: "/", replace: true });

export const router = createBrowserRouter([
  {
    path: "/",
    Component: Root,
    children: [
      { index: true, Component: HomeView },
      { path: "agent", Component: ChatView },
      { path: "chat/:conversationId", Component: ChatView },
      { path: "projects/:id", Component: ProjectDetailProjects },
      // Projects and case studies live in the home launcher; keep old links working.
      { path: "projects", Component: ToHome },
      { path: "cases", Component: ToHome },
      { path: "cases/:id", Component: ProjectDetailCases },
      { path: "review/:token", Component: ProjectReview },
      { path: "contact", Component: ContactView },
      { path: "about", Component: AboutView },
      { path: "game", Component: GameView },
      { path: "login-editor", Component: () => null },
      { path: "*", Component: NotFound },
    ],
  },
]);
