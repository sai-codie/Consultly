"use strict";

// All animation and form logic stays in the browser. Authentication stays in login.php.
const studentTab = document.getElementById("studentTab");
const lecturerTab = document.getElementById("lecturerTab");
const userIdLabel = document.getElementById("userIdLabel");
const roleInput = document.getElementById("roleInput");
const userIdInput = document.getElementById("userId");
const passwordInput = document.getElementById("password");
const showPassword = document.getElementById("showPassword");
const loginForm = document.getElementById("loginForm");
const errorBox = document.getElementById("errorBox");
const loginButton = document.getElementById("loginButton");
const loginButtonText = document.getElementById("loginButtonText");
const stage = document.getElementById("ollieStage");
const mascotMessage = document.getElementById("ollieMessage");
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

const messages = {
  idle: "Hi, I'm Ollie! Let's get you signed in.",
  typing: "Hmm… who do we have here?",
  password: "No peeking. Owl's honour!",
  peek: "I'll keep your password a secret.",
  visible: "Privacy first. I'll look away!",
  confused: "Wait… are we in the right portal?",
  error: "Hmm… something doesn't look quite right.",
  waiting: "One moment, checking your details…",
  success: "Hoot hoot! Welcome back!",
  missing: "Let's fill in those details first.",
  connection: "Looks like we lost our connection."
};
let busy = false;
let feedbackState = "";
let peekTimer = 0;
let blinkTimer = 0;
let blinkEnd = 0;
let pointerFrame = 0;
let pointer = null;

function setOllie(state, message) {
  if (stage.dataset.state !== state) {
    stage.dataset.state = state;
    stage.classList.remove("blink");
  }
  if (state !== "idle") stage.dataset.look = "center";
  mascotMessage.textContent = message || messages[state] || messages.idle;
  if (["password", "peek", "visible", "error", "confused", "waiting", "success"].includes(state)) {
    setGaze(state === "error" ? 3 : 0, state === "waiting" ? -6 : 0);
  }
}
function setGaze(x, y) {
  stage.style.setProperty("--gaze-x", (x * 1.5).toFixed(1) + "px");
  stage.dataset.tracking = String(Math.abs(x) + Math.abs(y) > .1);
  stage.style.setProperty("--gaze-y", (y * 1.3).toFixed(1) + "px");
}
function setFeedback(message = "", tone = "empty") {
  errorBox.textContent = message;
  errorBox.dataset.tone = tone;
}
function clearFeedback() {
  feedbackState = "";
  setFeedback();
  userIdInput.removeAttribute("aria-invalid");
  passwordInput.removeAttribute("aria-invalid");
}
function cancelPeek() {
  window.clearTimeout(peekTimer);
  peekTimer = 0;
}

// This is a format hint, not a lookup. It cannot reveal whether an account exists.
// Consultly's example staff IDs start with STF; example matric numbers have six digits.
// Other ID formats and email addresses remain valid and are never blocked by this hint.
function possibleRoleMismatch() {
  const id = userIdInput.value.trim();
  return (roleInput.value === "STUDENT" && /^STF\d+$/i.test(id)) ||
         (roleInput.value === "LECTURER" && /^\d{6}$/.test(id));
}
function syncOllie() {
  cancelPeek();
  if (busy || feedbackState) return;
  if (document.activeElement === passwordInput || document.activeElement === showPassword) {
    setOllie(passwordInput.type === "text" ? "visible" : "password");
  } else if (possibleRoleMismatch()) {
    setOllie("confused");
  } else if (document.activeElement === userIdInput) {
    setOllie("typing");
    setGaze(9, 2);
  } else {
    setOllie("idle");
    setGaze(0, 0);
  }
}
function chooseRole(role) {
  if (busy) return;
  roleInput.value = role;
  const student = role === "STUDENT";
  studentTab.classList.toggle("active", student);
  lecturerTab.classList.toggle("active", !student);
  studentTab.setAttribute("aria-pressed", String(student));
  lecturerTab.setAttribute("aria-pressed", String(!student));
  userIdLabel.textContent = student ? "Student ID or email" : "Lecturer ID or email";
  userIdInput.placeholder = student ? "Enter your matric number or email" : "Enter your staff ID or email";
  clearFeedback();
  // Reset password visibility when switching between roles.
  passwordInput.type = "password";
  showPassword.setAttribute("aria-pressed", "false");
  showPassword.setAttribute("aria-label", "Show password");
  if (possibleRoleMismatch()) setOllie("confused");
  else setOllie("idle", student ? "Student portal it is!" : "Welcome, lecturer!");
}
studentTab.addEventListener("click", () => chooseRole("STUDENT"));
lecturerTab.addEventListener("click", () => chooseRole("LECTURER"));

userIdInput.addEventListener("focus", syncOllie);
userIdInput.addEventListener("input", () => {
  clearFeedback();
  syncOllie();
  if (!possibleRoleMismatch()) setGaze(5 + Math.min(userIdInput.value.length * .20, 3), 2);
});
passwordInput.addEventListener("focus", syncOllie);
passwordInput.addEventListener("input", () => {
  clearFeedback();
  cancelPeek();
  if (passwordInput.type === "text") {
    setOllie("visible");
    return;
  }
  setOllie("password");
  // No password characters are read or used by the animation.
  // An occasional playful peek is triggered solely by the input event.
  if (!reduceMotion.matches) {
    peekTimer = window.setTimeout(() => {
      if (!busy && !feedbackState && document.activeElement === passwordInput &&
          passwordInput.type === "password") {
        setOllie("peek");
        peekTimer = window.setTimeout(() => {
          if (!busy && !feedbackState && document.activeElement === passwordInput) setOllie("password");
        }, 850);
      }
    }, 650);
  }
});
for (const input of [userIdInput, passwordInput, showPassword]) {
  input.addEventListener("blur", () => window.setTimeout(syncOllie, 0));
}
showPassword.addEventListener("focus", syncOllie);
showPassword.addEventListener("click", () => {
  cancelPeek();
  const reveal = passwordInput.type === "password";
  passwordInput.type = reveal ? "text" : "password";
  showPassword.setAttribute("aria-pressed", String(reveal));
  showPassword.setAttribute("aria-label", reveal ? "Hide password" : "Show password");
  if (!busy) setOllie(reveal ? "visible" : "password");
});

// Idle pointer tracking; no sensitive form values are used.
document.addEventListener("pointermove", event => {
  if (reduceMotion.matches || event.pointerType === "touch") return;
  pointer = { x: event.clientX, y: event.clientY };
  if (pointerFrame) return;
  pointerFrame = requestAnimationFrame(() => {
    pointerFrame = 0;
    if (stage.dataset.state !== "idle" || !pointer) return;
    const rect = stage.getBoundingClientRect();
    const dx = pointer.x - (rect.left + rect.width / 2);
    const dy = pointer.y - (rect.top + rect.height * .45);
    const magnitude = Math.max(120, Math.hypot(dx, dy));
    setGaze(dx / magnitude * 8, dy / magnitude * 6);
  });
});
function scheduleBlink() {
  blinkTimer = window.setTimeout(() => {
    const state = stage.dataset.state;
    if (!reduceMotion.matches && ["idle", "typing"].includes(state)) {
      stage.classList.add("blink");
      blinkEnd = window.setTimeout(() => stage.classList.remove("blink"), 180);
    }
    scheduleBlink();
  }, 3200 + Math.random() * 2600);
}
scheduleBlink();
window.addEventListener("pagehide", () => {
  window.clearTimeout(blinkTimer);
  window.clearTimeout(blinkEnd);
  cancelPeek();
});
window.addEventListener("pageshow", (event) => {
  if (event.persisted) {
    busy = false;
    lockForm(false);
    clearFeedback();
    setOllie("idle");
    scheduleBlink();
  }
});

function lockForm(locked) {
  for (const control of [studentTab, lecturerTab, userIdInput, passwordInput, showPassword, loginButton]) {
    control.disabled = locked;
  }
  loginForm.setAttribute("aria-busy", String(locked));
  loginButtonText.textContent = locked ? "Signing in…" : "Log in";
}

loginForm.addEventListener("submit", async event => {
  event.preventDefault();
  if (busy) return;
  cancelPeek();
  clearFeedback();

  const missingId = !userIdInput.value.trim();
  // Only the existing PHP endpoint decides whether this password is correct.
  const missingPassword = !passwordInput.value.length;
  if (missingId || missingPassword) {
    const missingField = missingId ? userIdInput : passwordInput;
    if (missingId) userIdInput.setAttribute("aria-invalid", "true");
    if (missingPassword) passwordInput.setAttribute("aria-invalid", "true");
    feedbackState = "missing";
    setFeedback("Please enter your ID or email and password.", "warning");
    missingField.focus();
    setOllie("idle", messages.missing);
    return;
  }

  // Read the submitted values before disabling controls; disabled fields aren't in FormData.
  const data = new FormData(loginForm);
  const role = roleInput.value;
  const roleHint = possibleRoleMismatch();
  busy = true;
  lockForm(true);
  setOllie("waiting");
  setFeedback("Checking your account…", "info");

  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 15000);
  let authenticated = false;
  try {
    const response = await fetch("login.php", {
      method: "POST",
      body: data,
      credentials: "same-origin",
      signal: controller.signal,
      headers: { "Accept": "application/json" }
    });
    if (!response.ok) throw new Error("Login request failed");
    const result = await response.json();

    if (result.status === "success" || result.success === true) {
      // Only approved internal destinations, matching the original PHP contract.
      const destinations = {
        STUDENT: "Student/studentDashboard.html",
        LECTURER: "Lecturer/lecturerUpcomingConsultations.html"
      };
      const expected = destinations[role];
      if (result.redirect && result.redirect !== expected) throw new Error("Unexpected redirect");
      authenticated = true;
      feedbackState = "success";
      setFeedback("Signed in successfully. Opening your portal…", "success");
      setOllie("success");
      loginButtonText.textContent = "Welcome back!";
      window.setTimeout(() => window.location.assign(expected), reduceMotion.matches ? 80 : 850);
    } else {
      // Deliberately use the same message for all credential errors.
      // The role reaction depends only on the entered ID's format, never account existence.
      feedbackState = "error";
      setFeedback("Couldn't sign in. Check your ID/email, password and selected role.", "error");
      userIdInput.setAttribute("aria-invalid", "true");
      passwordInput.setAttribute("aria-invalid", "true");
      setOllie(roleHint ? "confused" : "error");
    }
  } catch (error) {
    feedbackState = "connection";
    setFeedback("Unable to connect. Please try again in a moment.", "error");
    setOllie("error", messages.connection);
  } finally {
    window.clearTimeout(timeout);
    if (!authenticated) {
      busy = false;
      lockForm(false);
    }
  }
});
