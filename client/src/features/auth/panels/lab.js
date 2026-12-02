// DEV-ONLY: registers the auth panels with the landing lab (route /lab, absent from production builds),
// so they can be filmed with Stageshow's film.mjs at the exact slot size:
//   /lab?id=authlogin&w=640&h=460&theme=dark      (select with --select "[data-lab]")
import LoginPanel from "./LoginPanel.jsx";
import SignupPanel from "./SignupPanel.jsx";

export const AUTH_LAB = {
    authlogin: { Comp: LoginPanel, slot: { desktop: { w: 640, h: 460 }, stack: { h: 460 } } },
    authsignup: { Comp: SignupPanel, slot: { desktop: { w: 640, h: 460 }, stack: { h: 460 } } },
};
