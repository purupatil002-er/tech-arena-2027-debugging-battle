import {
  auth, db, signInAnonymously,
  ref, get, set, update, push, onValue, serverTimestamp
} from "../firebase-config.js";

const $ = id => document.getElementById(id);

const screens = [
  "registerScreen", "readyScreen",
  "gameScreen", "resultScreen", "lockedScreen"
];

function showScreen(id) {
  screens.forEach(screen => $(screen).classList.add("hidden"));
  $(id).classList.remove("hidden");
}

const BANK = {
  "C": [
    ["Find the missing semicolon.","int main() {\n int a = 10\n printf(\"%d\", a);\n return 0;\n}",["After 10","After main()","After return"],0],
    ["Which operator checks equality?","int x = 5;\nif (x ___ 5) {\n printf(\"Yes\");\n}",["=","==","!="],1],
    ["Identify the array error.","int a[3] = {1,2,3};\nprintf(\"%d\", a[3]);",["Array must have 4 elements","Last valid index is 2","No error"],1],
    ["Which header is needed for printf?","int main() {\n printf(\"Hello\");\n return 0;\n}",["<string.h>","<stdio.h>","<math.h>"],1],
    ["Find the incorrect format specifier.","float price = 12.5;\nprintf(\"%d\", price);",["%f should be used","%c should be used","No error"],0],
    ["What is wrong with this condition?","int age = 20;\nif (age = 18) {\n printf(\"Adult\");\n}",["Use == for comparison","Use != for comparison","Missing printf"],0],
    ["Find the missing pointer operator.","int a = 10;\nint *p = &a;\nprintf(\"%d\", ___p);",["p","&p","*p"],2],
    ["What is the correct loop condition to print 1 to 5?","for(int i=1; i ___ 5; i++) {\n printf(\"%d\", i);\n}",["<","<=","!="],1],
    ["Find the missing return statement.","int add(int a,int b) {\n int sum = a+b;\n ___;\n}",["printf(sum)","return sum","break"],1],
    ["Which statement correctly declares a character?","___ grade = 'A';",["char","string","character"],0]
  ],

  "C++": [
    ["Which object prints output?","#include <iostream>\nint main() {\n ___ << \"Hello\";\n}",["cin","cout","print"],1],
    ["Find the missing namespace.","#include <iostream>\nint main() {\n cout << \"Hi\";\n}",["using namespace std;","include std;","namespace cout;"],0],
    ["Which operator checks equality?","int x=10;\nif(x ___ 10) cout << x;",["=","==","!="],1],
    ["Find the missing semicolon.","int main() {\n int number = 25\n cout << number;\n}",["After main","After 25","After cout"],1],
    ["Which header supports string?","#include <iostream>\n___\nint main(){ string name=\"Sam\"; }",["#include <string>","#include <text>","#include <char>"],0],
    ["What is wrong with this loop?","for(int i=0; i<=5; i++) {\n cout << i;\n}",["It prints 0 to 5","It is infinite","It has no condition"],0],
    ["Which symbol accesses a member through a pointer?","Student *s;\ns ___ name;",[".","->","::"],1],
    ["Find the incorrect function return.","int square(int n) {\n return n*n;\n}\nvoid main() { }",["square must return int","void main is standard","No error"],1],
    ["Which keyword creates an object dynamically?","int *p = ___ int(5);",["new","malloc","create"],0],
    ["Which access modifier allows access only inside a class?","class Demo {\n ___:\n int secret;\n};",["public","protected","private"],2]
  ],

  "Java": [
    ["Choose the correct main parameter.","public static void main( ___ ) { }",["String args[]","String[] args","Both A and B"],2],
    ["Which method compares String values?","String a=\"Hi\", b=\"Hi\";\nif(a.___(b)) { }",["==","equals()","compare"],1],
    ["Find the missing semicolon.","int number = 20\nSystem.out.println(number);",["After int","After 20","After println"],1],
    ["Which keyword creates an object?","Student s = ___ Student();",["new","this","class"],0],
    ["Which keyword inherits a class?","class Child ___ Parent { }",["implements","extends","inherits"],1],
    ["Which type stores true or false?","___ active = true;",["int","boolean","char"],1],
    ["Which block handles exceptions?","try { }\n___ (Exception e) { }",["catch","error","finally"],0],
    ["Which method is the program entry point?","public static void ___(String[] args) { }",["start","main","run"],1],
    ["Which keyword prevents inheritance?","___ class FinalDemo { }",["static","final","private"],1],
    ["What is the correct array declaration?","int ___ = new int[5];",["numbers[]","numbers()","numbers{}"],0]
  ],

  "Python": [
    ["Find the missing colon.","age = 18\nif age >= 18\n    print(\"Eligible\")",["After if condition","After print","After age"],0],
    ["What does range(5) produce?","for i in range(5):\n    print(i)",["1 to 5","0 to 4","0 to 5"],1],
    ["Find the indentation error.","if True:\nprint(\"Hello\")",["Missing colon","print needs indentation","Wrong condition"],1],
    ["Which symbol starts a comment?","___ This is a comment",["//","#","<!--"],1],
    ["Which function reads input?","name = ___(\"Enter name: \")",["scan","input","read"],1],
    ["Which operator checks equality?","if age ___ 18:\n    print(\"Adult\")",["=","==","!="],1],
    ["Which method adds an item to a list?","items = [1,2]\nitems.___(3)",["append","add","insertEnd"],0],
    ["What is the correct function definition?","___ greet():\n    print(\"Hello\")",["function greet","def greet","create greet"],1],
    ["Which keyword handles an alternative condition?","if x > 5:\n    print(\"High\")\n___:\n    print(\"Low\")",["else","otherwise","then"],0],
    ["Find the incorrect list index.","items = [10,20,30]\nprint(items[3])",["Last valid index is 2","Lists start at 1","No error"],0]
  ]
};

let player = null;
let questions = [];
let questionIndex = 0;
let selected = null;
let score = 0;
let correct = 0;
let violations = 0;
let seconds = 900;
let timerInterval = null;
let gameEnded = false;
let monitoring = false;

function shuffle(array) {
  const copy = [...array];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function lockKey(uid) {
  return `debuggingBattleLocked_${uid}`;
}

function lockLocally(reason) {
  if (player) {
    localStorage.setItem(lockKey(player.uid), JSON.stringify({
      locked: true,
      reason,
      time: Date.now()
    }));
  }
}

async function recordViolation(reason) {
  if (!player) return;

  violations++;

  try {
    await set(push(ref(db, `violations/${player.uid}`)), {
      reason,
      time: Date.now(),
      question: questionIndex + 1
    });

    await update(ref(db, `participants/${player.uid}`), {
      violations,
      lastViolation: reason,
      updatedAt: serverTimestamp()
    });
  } catch (error) {
    console.error("Could not save violation:", error);
  }
}

function cleanupMonitoring() {
  document.removeEventListener("visibilitychange", visibilityHandler);
  window.removeEventListener("pagehide", pageHideHandler);
  document.removeEventListener("fullscreenchange", fullscreenHandler);
  monitoring = false;
}

async function lockSession(reason) {
  if (!player || gameEnded) return;

  // Lock immediately on this browser, before the network request.
  gameEnded = true;
  lockLocally(reason);
  clearInterval(timerInterval);
  cleanupMonitoring();

  try {
    await update(ref(db, `participants/${player.uid}`), {
      status: "locked",
      locked: true,
      lockReason: reason,
      score,
      correct,
      violations,
      finishedAt: serverTimestamp()
    });
  } catch (error) {
    console.error("Firebase lock update failed:", error);
  }

  $("lockedId").textContent = player.uid.slice(0, 8).toUpperCase();
  showScreen("lockedScreen");

  if (document.fullscreenElement) {
    document.exitFullscreen().catch(() => {});
  }
}

function visibilityHandler() {
  if (monitoring && document.visibilityState === "hidden") {
    lockSession("Participant switched tabs or hid the challenge.");
  }
}

function pageHideHandler() {
  if (monitoring) {
    lockSession("Participant left or closed the challenge page.");
  }
}

function fullscreenHandler() {
  if (monitoring && !document.fullscreenElement) {
    lockSession("Participant exited fullscreen mode.");
  }
}

function startMonitoring() {
  monitoring = true;

  document.addEventListener("visibilitychange", visibilityHandler);
  window.addEventListener("pagehide", pageHideHandler);
  document.addEventListener("fullscreenchange", fullscreenHandler);
}

async function checkParticipant(uid) {
  player = { uid };

  const localLock = localStorage.getItem(lockKey(uid));
  const snapshot = await get(ref(db, `participants/${uid}`));

  if (!snapshot.exists()) {
    showScreen("registerScreen");
    return;
  }

  const data = snapshot.val();

  if (localLock || data.locked ||
      ["locked", "completed", "disqualified"].includes(data.status)) {
    $("lockedId").textContent = uid.slice(0, 8).toUpperCase();
    showScreen("lockedScreen");
    return;
  }

  if (data.status === "in-progress") {
    await lockSession("Challenge page was reopened or refreshed during an active test.");
    return;
  }

  player = {
    uid,
    name: data.name,
    year: data.year,
    branch: data.branch,
    language: data.language
  };

  $("participantId").textContent = uid.slice(0, 8).toUpperCase();
  showScreen("readyScreen");
}

$("registerForm").addEventListener("submit", async event => {
  event.preventDefault();

  try {
    const user = auth.currentUser || (await signInAnonymously(auth)).user;
    const uid = user.uid;

    const existing = await get(ref(db, `participants/${uid}`));

    if (existing.exists()) {
      await checkParticipant(uid);
      return;
    }

    player = {
      uid,
      name: $("name").value.trim(),
      year: $("year").value,
      branch: $("branch").value,
      language: $("language").value
    };

    await set(ref(db, `participants/${uid}`), {
      ...player,
      score: 0,
      correct: 0,
      violations: 0,
      locked: false,
      status: "registered",
      registeredAt: serverTimestamp()
    });

    $("participantId").textContent = uid.slice(0, 8).toUpperCase();
    showScreen("readyScreen");
  } catch (error) {
    alert("Registration failed: " + error.message);
  }
});

$("startBtn").addEventListener("click", async () => {
  if (!player || gameEnded) return;

  try {
    const current = await get(ref(db, `participants/${player.uid}`));
    if (!current.exists() || current.val().locked ||
        current.val().status !== "registered") {
      showScreen("lockedScreen");
      return;
    }

    // Fullscreen is required for this competition configuration.
    if (!document.fullscreenElement) {
      try {
        await document.documentElement.requestFullscreen();
      } catch {
        alert("Fullscreen is required. Please use a supported browser and try again.");
        return;
      }
    }

    const language = player.language;

    const pool = language === "All"
      ? Object.entries(BANK).flatMap(([lang, list]) =>
          list.map(item => ({ lang, item }))
        )
      : BANK[language].map(item => ({ lang: language, item }));

    questions = shuffle(pool).slice(0, 10);

    questionIndex = 0;
    selected = null;
    score = 0;
    correct = 0;
    violations = 0;
    seconds = 900;
    gameEnded = false;

    await update(ref(db, `participants/${player.uid}`), {
      status: "in-progress",
      startedAt: serverTimestamp(),
      score: 0,
      correct: 0,
      violations: 0
    });

    // Watch for organizer disqualification.
    onValue(ref(db, `adminActions/${player.uid}`), snapshot => {
      if (snapshot.val()?.disqualified && !gameEnded) {
        lockSession("Organizer disqualified this participant.");
      }
    });

    startMonitoring();
    showScreen("gameScreen");
    renderQuestion();

    timerInterval = setInterval(() => {
      seconds--;

      const min = String(Math.floor(seconds / 60)).padStart(2, "0");
      const sec = String(seconds % 60).padStart(2, "0");

      $("timer").textContent = `${min}:${sec}`;

      if (seconds <= 0) {
        finishGame("Time limit completed.");
      }
    }, 1000);

  } catch (error) {
    alert("Unable to start: " + error.message);
  }
});

function renderQuestion() {
  selected = null;

  const q = questions[questionIndex];
  const [question, code, options] = q.item;

  $("questionNo").textContent = `${questionIndex + 1}/10`;
  $("score").textContent = score;
  $("languageTag").textContent = q.lang;
  $("question").textContent = question;
  $("code").textContent = code;
  $("feedback").textContent = "";
  $("nextBtn").disabled = true;
  $("nextBtn").textContent = questionIndex === 9
    ? "FINISH BATTLE →"
    : "SUBMIT ANSWER →";

  $("options").innerHTML = "";

  options.forEach((option, index) => {
    const button = document.createElement("button");
    button.className = "option";
    button.textContent = `${String.fromCharCode(65 + index)}. ${option}`;

    button.addEventListener("click", () => {
      selected = index;

      document.querySelectorAll(".option").forEach(element =>
        element.classList.remove("selected")
      );

      button.classList.add("selected");
      $("nextBtn").disabled = false;
    });

    $("options").appendChild(button);
  });
}

$("nextBtn").addEventListener("click", async () => {
  if (selected === null || gameEnded) return;

  const q = questions[questionIndex];
  const answer = q.item[3];

  if (selected === answer) {
    score += 10;
    correct++;
    $("feedback").textContent = "Correct answer! +10 points.";
  } else {
    $("feedback").textContent = "Incorrect answer.";
  }

  try {
    await update(ref(db, `participants/${player.uid}`), {
      score,
      correct,
      answered: questionIndex + 1,
      updatedAt: serverTimestamp()
    });
  } catch (error) {
    console.error("Score update failed:", error);
  }

  questionIndex++;

  if (questionIndex >= 10) {
    finishGame("All 10 questions completed.");
  } else {
    renderQuestion();
  }
});

async function finishGame(message) {
  if (gameEnded) return;

  gameEnded = true;
  clearInterval(timerInterval);
  cleanupMonitoring();

  try {
    await update(ref(db, `participants/${player.uid}`), {
      status: "completed",
      score,
      correct,
      violations,
      locked: true,
      finishReason: message,
      finishedAt: serverTimestamp()
    });
  } catch (error) {
    console.error("Final result update failed:", error);
  }

  $("finalScore").textContent = `${score}/100`;
  $("resultName").textContent = player.name;
  $("correctCount").textContent = correct;
  $("violationCount").textContent = violations;
  $("resultMessage").textContent = message;

  showScreen("resultScreen");

  if (document.fullscreenElement) {
    document.exitFullscreen().catch(() => {});
  }
}

$("printBtn").addEventListener("click", () => window.print());

// Restore the authenticated participant when the page is reopened.
if (auth.currentUser) {
  checkParticipant(auth.currentUser.uid).catch(console.error);
} else {
  import("../firebase-config.js").then(({ onAuthStateChanged }) => {
    onAuthStateChanged(auth, user => {
      if (user) checkParticipant(user.uid).catch(console.error);
    });
  });
}