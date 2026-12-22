import {
  auth, db, signInWithEmailAndPassword,
  signOut, ref, get, update, onValue
} from "../firebase-config.js";

const $ = id => document.getElementById(id);

let participants = {};
let violations = {};
let actions = {};
let unsubscribe = [];

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&":"&amp;",
    "<":"&lt;",
    ">":"&gt;",
    '"':"&quot;",
    "'":"&#39;"
  })[char]);
}

$("loginForm").addEventListener("submit", async event => {
  event.preventDefault();
  $("loginError").textContent = "";

  try {
    const credential = await signInWithEmailAndPassword(
      auth,
      $("email").value.trim(),
      $("password").value
    );

    const adminCheck = await get(
      ref(db, `admins/${credential.user.uid}`)
    );

    if (adminCheck.val() !== true) {
      await signOut(auth);
      throw new Error("This account is not authorized.");
    }

    $("loginScreen").classList.add("hidden");
    $("dashboard").classList.remove("hidden");
    $("logoutBtn").classList.remove("hidden");

    startDashboard();

  } catch (error) {
    $("loginError").textContent = error.message;
  }
});

function startDashboard() {
  unsubscribe.forEach(fn => fn());
  unsubscribe = [];

  unsubscribe.push(
    onValue(ref(db, "participants"), snapshot => {
      participants = snapshot.val() || {};
      render();
    })
  );

  unsubscribe.push(
    onValue(ref(db, "violations"), snapshot => {
      violations = snapshot.val() || {};
      render();
    })
  );

  unsubscribe.push(
    onValue(ref(db, "adminActions"), snapshot => {
      actions = snapshot.val() || {};
      render();
    })
  );
}

function isLocked(person) {
  return person.locked === true ||
    person.status === "locked" ||
    person.status === "disqualified" ||
    actions[person.uid]?.disqualified === true;
}

function render() {
  const people = Object.values(participants);

  $("totalPlayers").textContent = people.length;
  $("activePlayers").textContent =
    people.filter(p => p.status === "in-progress" && !isLocked(p)).length;
  $("completedPlayers").textContent =
    people.filter(p => p.status === "completed").length;
  $("lockedPlayers").textContent =
    people.filter(isLocked).length;

  renderPlayers(people);
  renderLeaderboard(people);
  renderViolations();
}

function renderPlayers(people) {
  const search = $("search").value.toLowerCase();

  const filtered = people.filter(p =>
    String(p.name).toLowerCase().includes(search) ||
    String(p.branch).toLowerCase().includes(search) ||
    String(p.year).toLowerCase().includes(search)
  );

  $("playersTable").innerHTML = filtered.length
    ? filtered.map(p => {
        const locked = isLocked(p);
        const status = locked ? "locked" : (p.status || "registered");

        return `
          <tr>
            <td>
              <strong>${escapeHTML(p.name)}</strong><br>
              <small>${escapeHTML(p.uid.slice(0,8))}</small>
            </td>
            <td>${escapeHTML(p.branch)}<br>${escapeHTML(p.year)}</td>
            <td>${escapeHTML(p.language)}</td>
            <td><strong>${Number(p.score || 0)}</strong></td>
            <td>${Number(p.violations || 0)}</td>
            <td><span class="status ${status}">${escapeHTML(status)}</span></td>
            <td>
              <button class="actionBtn"
                data-id="${escapeHTML(p.uid)}"
                ${locked ? "disabled" : ""}>
                ${locked ? "LOCKED" : "DISQUALIFY"}
              </button>
            </td>
          </tr>
        `;
      }).join("")
    : '<tr><td colspan="7">No participants found.</td></tr>';

  document.querySelectorAll(".actionBtn").forEach(button => {
    button.addEventListener("click", () => {
      disqualify(button.dataset.id);
    });
  });
}

function renderLeaderboard(people) {
  const ranked = [...people].sort(
    (a,b) => Number(b.score || 0) - Number(a.score || 0)
  );

  $("leaderboard").innerHTML = ranked.length
    ? ranked.map((p,index) => `
        <tr>
          <td>#${index + 1}</td>
          <td>${escapeHTML(p.name)}</td>
          <td>${Number(p.score || 0)}</td>
          <td>${Number(p.correct || 0)}</td>
          <td>${isLocked(p) ? "LOCKED" : escapeHTML(p.status)}</td>
        </tr>
      `).join("")
    : '<tr><td colspan="5">No participants yet.</td></tr>';
}

function renderViolations() {
  const events = [];

  Object.entries(violations).forEach(([uid,list]) => {
    Object.values(list || {}).forEach(item => {
      events.push({
        name: participants[uid]?.name || "Unknown participant",
        reason: item.reason || "Unknown activity",
        time: item.time || 0
      });
    });
  });

  events.sort((a,b) => b.time - a.time);

  $("violationFeed").innerHTML = events.length
    ? events.slice(0,50).map(item => `
        <div class="feedItem">
          <strong>${escapeHTML(item.name)}</strong>
          <p>${escapeHTML(item.reason)}</p>
          <small class="muted">
            ${item.time ? new Date(item.time).toLocaleString() : "Time unavailable"}
          </small>
        </div>
      `).join("")
    : '<p class="muted">No suspicious activity recorded.</p>';
}

async function disqualify(uid) {
  const person = participants[uid];
  if (!person || isLocked(person)) return;

  if (!confirm(`Disqualify ${person.name}? This cannot be undone from this dashboard.`)) {
    return;
  }

  try {
    await update(ref(db, `adminActions/${uid}`), {
      disqualified: true,
      reason: "Disqualified by organizer",
      updatedAt: Date.now()
    });

    await update(ref(db, `participants/${uid}`), {
      status: "locked",
      locked: true,
      lockReason: "Disqualified by organizer"
    });

    alert("Participant locked.");
  } catch (error) {
    alert("Action failed: " + error.message);
  }
}

$("search").addEventListener("input", render);

$("logoutBtn").addEventListener("click", async () => {
  unsubscribe.forEach(fn => fn());
  unsubscribe = [];

  await signOut(auth);

  $("dashboard").classList.add("hidden");
  $("loginScreen").classList.remove("hidden");
  $("logoutBtn").classList.add("hidden");
});