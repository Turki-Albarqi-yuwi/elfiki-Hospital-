/* =====================================================
   demo-engine.js — Client-side interactive backend for
   Elfiki-hospital / مستشفى الفكي GitHub Pages preview.
   Runs BEFORE static/app.js so fetch() and query params
   work seamlessly with zero server required.
   ===================================================== */
(function () {
    "use strict";

    const STORAGE_KEY = "elfiki_demo_db_v1";
    const SESSION_KEY = "elfiki_demo_emp_id";
    const LANG = document.documentElement.lang === "ar" ? "ar" : "en";
    const I18N = window.DEMO_I18N || {};
    const DB_AR = window.DEMO_DB_AR || {};
    const MIN_PW = 8;
    const DEFAULT_PW = "pass123";
    const MAX_VISITORS_PER_SLOT = 2;

    function esc(v) {
        return String(v == null ? "" : v).replace(/[&<>"']/g, (c) =>
            ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]
        );
    }

    function t(key, vars) {
        let s = I18N[key] || (window.I18N && window.I18N[key]) || key;
        if (vars) {
            for (const [k, v] of Object.entries(vars)) {
                s = s.replaceAll(`{${k}}`, String(v));
            }
        }
        return s;
    }

    function tr(val) {
        if (val == null) return "";
        return LANG === "ar" ? (DB_AR[val] || val) : val;
    }

    function isoDate(d) {
        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    }

    function nowStamp() {
        const d = new Date();
        return `${isoDate(d)} ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
    }

    function nextWorkDay(offsetDays) {
        const d = new Date();
        d.setHours(0, 0, 0, 0);
        let added = 0;
        while (added < offsetDays) {
            d.setDate(d.getDate() + 1);
            const wd = d.getDay(); // 0=Sun..5=Fri, 6=Sat
            if (wd !== 5 && wd !== 6) added++;
        }
        return isoDate(d);
    }

    function makeSlots(startH, endH) {
        const out = [];
        for (let m = startH * 60; m < endH * 60; m += 30) {
            out.push(`${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`);
        }
        return out;
    }

    const APPT_SLOTS = makeSlots(8, 14);
    const VISIT_SLOTS = [...makeSlots(10, 13), ...makeSlots(16, 20)];

    function timeLabel(hm) {
        const [h, m] = hm.split(":").map(Number);
        const suffix = LANG === "ar" ? (h < 12 ? "ص" : "م") : (h < 12 ? "AM" : "PM");
        return `${(h % 12) || 12}:${String(m).padStart(2, "0")} ${suffix}`;
    }

    function isPastSlot(dayIso, hm) {
        const [y, mo, da] = dayIso.split("-").map(Number);
        const [h, mi] = hm.split(":").map(Number);
        return new Date(y, mo - 1, da, h, mi) <= new Date();
    }

    function phoneOk(phone) {
        const digits = phone.replace(/\D/g, "");
        return /^[0-9+\-\s()]+$/.test(phone) && digits.length >= 10 && digits.length <= 15;
    }

    // -----------------------------------------------------
    // Seeded database matching sql/schema_eer.sql + sql/website_addon.sql
    // -----------------------------------------------------
    function seedDatabase() {
        const d1 = nextWorkDay(1);
        const d2 = nextWorkDay(2);
        const d3 = nextWorkDay(3);
        const today = isoDate(new Date());

        return {
            nextEmpId: 804,
            nextPatientId: 10,
            nextApptId: 5,
            departments: [
                { dept_id: 4, name: "Administration", type: "Administration" },
                { dept_id: 1, name: "Emergency", type: "Clinical" },
                { dept_id: 2, name: "Pharmacy", type: "Support" },
                { dept_id: 3, name: "Intensive Care", type: "Clinical" },
                { dept_id: 6, name: "Dentistry", type: "Specialty" },
                { dept_id: 7, name: "Psychology", type: "Specialty" },
                { dept_id: 8, name: "Cardiology", type: "Specialty" },
                { dept_id: 9, name: "Dermatology", type: "Specialty" },
                { dept_id: 10, name: "Orthopedics", type: "Specialty" },
            ],
            employees: [
                { emp_id: 506, full_name: "Abdullah Al-Rasheed", dept_id: 4, emp_type: "NON_MEDICAL", role: "CEO", job_title: "Chief Executive Officer", phone: "0500000506", password: DEFAULT_PW, is_active: 1 },
                { emp_id: 412, full_name: "Nawaf Al-Muqrin", dept_id: 4, emp_type: "NON_MEDICAL", role: "HR", job_title: "HR Manager", phone: "0500000412", password: DEFAULT_PW, is_active: 1 },
                { emp_id: 318, full_name: "Faiseal Abo Zaid", dept_id: 2, emp_type: "NON_MEDICAL", role: "PHARMACIST", job_title: "Pharmacist", phone: "0500000318", password: DEFAULT_PW, is_active: 1 },
                { emp_id: 701, full_name: "Dr. Omar Hassan", dept_id: 1, emp_type: "MEDICAL", role: "DOCTOR", job_title: "Emergency Medicine", phone: "0500000701", password: DEFAULT_PW, is_active: 1 },
                { emp_id: 702, full_name: "Dr. Layla Nasser", dept_id: 3, emp_type: "MEDICAL", role: "DOCTOR", job_title: "Critical Care", phone: "0500000702", password: DEFAULT_PW, is_active: 1 },
                { emp_id: 803, full_name: "Nurse Hana Saeed", dept_id: 1, emp_type: "MEDICAL", role: "STAFF", job_title: "Nursing", phone: "0500000803", password: DEFAULT_PW, is_active: 1 },
                { emp_id: 721, full_name: "Dr. Reem Al-Shehri", dept_id: 6, emp_type: "MEDICAL", role: "DOCTOR", job_title: "Dentist", phone: "0500000721", password: DEFAULT_PW, is_active: 1 },
                { emp_id: 722, full_name: "Dr. Lama Al-Harbi", dept_id: 6, emp_type: "MEDICAL", role: "DOCTOR", job_title: "Dentist", phone: "0500000722", password: DEFAULT_PW, is_active: 1 },
                { emp_id: 731, full_name: "Dr. Turki Al-Barqi", dept_id: 7, emp_type: "MEDICAL", role: "DOCTOR", job_title: "Psychologist", phone: "0500000731", password: DEFAULT_PW, is_active: 1 },
                { emp_id: 732, full_name: "Dr. Nasser Al-Otaibi", dept_id: 7, emp_type: "MEDICAL", role: "DOCTOR", job_title: "Psychologist", phone: "0500000732", password: DEFAULT_PW, is_active: 1 },
                { emp_id: 741, full_name: "Dr. Sultan Al-Qahtani", dept_id: 8, emp_type: "MEDICAL", role: "DOCTOR", job_title: "Cardiologist", phone: "0500000741", password: DEFAULT_PW, is_active: 1 },
                { emp_id: 742, full_name: "Dr. Abeer Al-Dossary", dept_id: 8, emp_type: "MEDICAL", role: "DOCTOR", job_title: "Cardiologist", phone: "0500000742", password: DEFAULT_PW, is_active: 1 },
                { emp_id: 751, full_name: "Dr. Hessa Al-Anazi", dept_id: 9, emp_type: "MEDICAL", role: "DOCTOR", job_title: "Dermatologist", phone: "0500000751", password: DEFAULT_PW, is_active: 1 },
                { emp_id: 752, full_name: "Dr. Faisal Al-Shammari", dept_id: 9, emp_type: "MEDICAL", role: "DOCTOR", job_title: "Dermatologist", phone: "0500000752", password: DEFAULT_PW, is_active: 1 },
                { emp_id: 761, full_name: "Dr. Majed Al-Ghamdi", dept_id: 10, emp_type: "MEDICAL", role: "DOCTOR", job_title: "Orthopedic Surgeon", phone: "0500000761", password: DEFAULT_PW, is_active: 1 },
                { emp_id: 762, full_name: "Dr. Noura Al-Subaie", dept_id: 10, emp_type: "MEDICAL", role: "DOCTOR", job_title: "Orthopedic Surgeon", phone: "0500000762", password: DEFAULT_PW, is_active: 1 },
            ],
            patients: [
                { patient_id: 1, full_name: "Mohammed Al-Salem", patient_type: "CRITICAL", room: "ICU-01", phone: "0501112233" },
                { patient_id: 2, full_name: "Huda Al-Otaibi", patient_type: "STABLE", room: "Ward A-12", phone: "0502223344" },
                { patient_id: 3, full_name: "Faisal Al-Dosari", patient_type: "STABLE", room: "Ward B-07", phone: "0503334455" },
                { patient_id: 4, full_name: "Saad Al-Mutairi", patient_type: "CRITICAL", room: "ICU-02", phone: "0504445566" },
                { patient_id: 5, full_name: "Mohammed Al-Harbi", patient_type: "OUTPATIENT", room: null, phone: "0551234567" },
                { patient_id: 6, full_name: "Sara Al-Qahtani", patient_type: "OUTPATIENT", room: null, phone: "0559876543" },
                { patient_id: 7, full_name: "Fahad Al-Zahrani", patient_type: "OUTPATIENT", room: null, phone: "0503456789" },
                { patient_id: 8, full_name: "Noura Al-Saud", patient_type: "OUTPATIENT", room: null, phone: "0544567890" },
            ],
            treatments: [
                { patient_id: 2, emp_id: 701, start_date: today, end_date: null },
                { patient_id: 1, emp_id: 702, start_date: today, end_date: null },
                { patient_id: 4, emp_id: 702, start_date: today, end_date: null },
                { patient_id: 3, emp_id: 741, start_date: today, end_date: null },
            ],
            appointments: [
                { appointment_id: 1, patient_id: 5, doctor_emp_id: 731, appt_date: d1, appt_time: "09:00", status: "BOOKED" },
                { appointment_id: 2, patient_id: 6, doctor_emp_id: 731, appt_date: d2, appt_time: "10:30", status: "BOOKED" },
                { appointment_id: 3, patient_id: 7, doctor_emp_id: 721, appt_date: d1, appt_time: "08:30", status: "BOOKED" },
                { appointment_id: 4, patient_id: 8, doctor_emp_id: 741, appt_date: d3, appt_time: "11:00", status: "BOOKED" },
            ],
            visits: [
                { patient_id: 2, visitor_name: "Mona Al-Otaibi", phone: "0550001122", date: today, time: "11:30" },
                { patient_id: 3, visitor_name: "Lama Al-Dosari", phone: "0550003344", date: today, time: "16:30" },
            ],
            prescriptions: [
                { dispensed_at: `${today} 09:00`, patient: "Huda Al-Otaibi", medication: "Amoxicillin 250mg", quantity: 20, pharmacy: "Pharmacy" },
                { dispensed_at: `${today} 10:00`, patient: "Mohammed Al-Salem", medication: "Morphine 10mg", quantity: 5, pharmacy: "Pharmacy" },
            ],
            warehouses: [
                { warehouse_id: 1, location: "Riyadh - North Distribution Center" },
                { warehouse_id: 2, location: "Riyadh - South Distribution Center" },
            ],
            pharmacy_wh: 1,
            stock: [
                { name: "Amoxicillin 250mg", per_wh: [280, 0] },
                { name: "Heparin 5000 IU", per_wh: [0, 120] },
                { name: "Morphine 10mg", per_wh: [45, 0] },
                { name: "Paracetamol 500mg", per_wh: [475, 225] },
            ],
            log: [
                { created_at: `${today} 08:15`, event_type: "APPOINTMENT", actor_name: "Mohammed Al-Harbi", details: `Dr. Turki Al-Barqi on ${d1} at 09:00`, ip_address: "demo-local" },
                { created_at: `${today} 08:30`, event_type: "VISIT", actor_name: "Mona Al-Otaibi", details: `Ward A-12 on ${today} at 11:30`, ip_address: "demo-local" },
            ],
        };
    }

    function loadDB() {
        try {
            const raw = localStorage.getItem(STORAGE_KEY);
            if (raw) return JSON.parse(raw);
        } catch (e) {}
        const seeded = seedDatabase();
        saveDB(seeded);
        return seeded;
    }

    function saveDB(db) {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
        } catch (e) {}
    }

    function addLog(db, event_type, actor_name, details) {
        db.log.unshift({
            created_at: nowStamp(),
            event_type,
            actor_name: String(actor_name || "").slice(0, 120),
            details: String(details || "").slice(0, 255),
            ip_address: "demo-local",
        });
        if (db.log.length > 200) db.log.length = 200;
    }

    function deptName(db, deptId) {
        const d = db.departments.find((x) => Number(x.dept_id) === Number(deptId));
        return d ? d.name : "";
    }

    function empById(db, id) {
        return db.employees.find((e) => Number(e.emp_id) === Number(id));
    }

    function patientById(db, id) {
        return db.patients.find((p) => Number(p.patient_id) === Number(id));
    }

    function showFlash(message, kind) {
        const main = document.getElementById("main-content");
        if (!main) return;
        let stack = main.querySelector(".flash-stack");
        if (!stack) {
            stack = document.createElement("div");
            stack.className = "flash-stack";
            main.prepend(stack);
        }
        stack.innerHTML = `<div class="message ${kind || "success"}" role="status">${esc(message)}</div>`;
        stack.scrollIntoView({ behavior: "smooth", block: "center" });
    }

    // -----------------------------------------------------
    // 1. Intercept /api/* requests for static GitHub Pages
    // -----------------------------------------------------
    const realFetch = window.fetch.bind(window);
    window.fetch = async function (input, init) {
        const urlStr = typeof input === "string" ? input : (input && input.url) || "";
        let parsed;
        try {
            parsed = new URL(urlStr, window.location.origin);
        } catch (e) {
            return realFetch(input, init);
        }

        if (parsed.pathname.endsWith("/api/appointment-slots")) {
            const db = loadDB();
            const doctorId = Number(parsed.searchParams.get("doctor_id"));
            const day = parsed.searchParams.get("date") || "";
            const booked = new Set(
                db.appointments
                    .filter((a) => a.status === "BOOKED" && Number(a.doctor_emp_id) === doctorId && a.appt_date === day)
                    .map((a) => a.appt_time)
            );
            const slots = APPT_SLOTS
                .filter((hm) => !isPastSlot(day, hm))
                .map((hm) => ({
                    time: hm,
                    label: timeLabel(hm),
                    available: !booked.has(hm),
                    reason: t("booked"),
                }));
            return new Response(JSON.stringify({ slots }), {
                status: 200,
                headers: { "Content-Type": "application/json" },
            });
        }

        if (parsed.pathname.endsWith("/api/visit-lookup")) {
            const db = loadDB();
            const day = parsed.searchParams.get("date") || "";
            const q = (parsed.searchParams.get("q") || "").trim().toLowerCase();
            if (!day || q.length < 2) {
                return new Response(JSON.stringify({ error: "invalid" }), {
                    status: 400,
                    headers: { "Content-Type": "application/json" },
                });
            }
            const admitted = db.patients.filter((p) => p.patient_type === "STABLE" || p.patient_type === "CRITICAL");
            const matches = admitted.filter((p) =>
                p.full_name.toLowerCase() === q ||
                (p.room && p.room.toLowerCase() === q)
            );
            if (!matches.length) {
                return new Response(JSON.stringify({ error: "not_found" }), {
                    status: 404,
                    headers: { "Content-Type": "application/json" },
                });
            }
            const patients = matches.map((p) => {
                const isRoomMatch = p.room && p.room.toLowerCase() === q && p.full_name.toLowerCase() !== q;
                const dayVisits = db.visits.filter((v) => Number(v.patient_id) === p.patient_id && v.date === day);
                const counts = {};
                dayVisits.forEach((v) => { counts[v.time] = (counts[v.time] || 0) + 1; });
                const uniqueTimes = [...new Set(dayVisits.map((v) => v.time))].sort();
                const slots = VISIT_SLOTS
                    .filter((hm) => !isPastSlot(day, hm))
                    .map((hm) => ({
                        time: hm,
                        label: timeLabel(hm),
                        available: p.patient_type !== "CRITICAL" && (counts[hm] || 0) < MAX_VISITORS_PER_SLOT,
                        reason: p.patient_type === "CRITICAL" ? t("icu_only") : t("slot_full"),
                    }));
                return {
                    id: p.patient_id,
                    name: isRoomMatch ? null : p.full_name,
                    room: p.room,
                    critical: p.patient_type === "CRITICAL",
                    visits: uniqueTimes,
                    visit_labels: uniqueTimes.map(timeLabel),
                    slots,
                };
            });
            return new Response(JSON.stringify({ patients }), {
                status: 200,
                headers: { "Content-Type": "application/json" },
            });
        }

        if (parsed.pathname.endsWith("/api/tts")) {
            // Return 503 so app.js smoothly falls back to browser Web Speech synthesis
            return new Response(JSON.stringify({ error: "no_key" }), {
                status: 503,
                headers: { "Content-Type": "application/json" },
            });
        }

        return realFetch(input, init);
    };

    // -----------------------------------------------------
    // 2. Sync dynamic doctors & URL query params BEFORE app.js runs
    // -----------------------------------------------------
    const apptForm = document.getElementById("apptForm");
    if (apptForm) {
        const db = loadDB();
        const deptSelect = document.getElementById("dept_id");
        const docSelect = document.getElementById("doctor_id");
        const specDeptIds = new Set(db.departments.filter((d) => d.type === "Specialty").map((d) => d.dept_id));
        const activeDocs = db.employees.filter((e) => e.is_active && e.role === "DOCTOR" && specDeptIds.has(Number(e.dept_id)));

        if (docSelect) {
            const firstOpt = docSelect.options[0] ? docSelect.options[0].textContent : t("choose_doctor");
            docSelect.innerHTML = `<option value="">${esc(firstOpt)}</option>` +
                activeDocs.map((d) =>
                    `<option value="${d.emp_id}" data-dept="${d.dept_id}">${esc(d.full_name)} · ${esc(tr(d.job_title))}</option>`
                ).join("");
        }

        const params = new URLSearchParams(window.location.search);
        const qDept = params.get("dept") || "";
        const qDoc = params.get("doctor") || "";
        if (qDept && deptSelect) deptSelect.value = qDept;
        if (qDoc) {
            apptForm.dataset.initialDoctor = qDoc;
            if (!qDept && deptSelect) {
                const found = activeDocs.find((d) => String(d.emp_id) === String(qDoc));
                if (found) deptSelect.value = String(found.dept_id);
            }
        }
    }

    // -----------------------------------------------------
    // 3. Handle Appointment & Visit form submissions locally
    // -----------------------------------------------------
    document.addEventListener("submit", (event) => {
        if (event.defaultPrevented) return;
        const form = event.target;

        // Appointment booking
        if (form.id === "apptForm") {
            event.preventDefault();
            const name = (form.querySelector("#patient_name")?.value || "").trim();
            const phone = (form.querySelector("#phone")?.value || "").trim();
            const doctorId = Number(form.querySelector("#doctor_id")?.value);
            const day = form.querySelector("#date")?.value || "";
            const picked = form.querySelector('input[name="time"]:checked');
            const slot = picked ? picked.value : "";

            if (!name || !phoneOk(phone) || !doctorId || !day || !slot) {
                showFlash(t("fill_all"), "error");
                return;
            }

            const db = loadDB();
            const doc = empById(db, doctorId);
            if (!doc || !doc.is_active) {
                showFlash(t("error_loading"), "error");
                return;
            }
            const dup = db.appointments.some((a) =>
                a.status === "BOOKED" && Number(a.doctor_emp_id) === doctorId && a.appt_date === day && a.appt_time === slot
            );
            if (dup) {
                showFlash(t("slot_taken"), "error");
                return;
            }

            let pat = db.patients.find((p) => p.full_name.toLowerCase() === name.toLowerCase() && p.phone === phone);
            if (!pat) {
                pat = { patient_id: db.nextPatientId++, full_name: name, patient_type: "OUTPATIENT", phone, room: null };
                db.patients.push(pat);
            }
            db.appointments.push({
                appointment_id: db.nextApptId++,
                patient_id: pat.patient_id,
                doctor_emp_id: doctorId,
                appt_date: day,
                appt_time: slot,
                status: "BOOKED",
            });
            addLog(db, "APPOINTMENT", name, `${doc.full_name} on ${day} at ${slot}`);
            saveDB(db);

            showFlash(t("appt_saved", { doctor: doc.full_name, date: day, time: timeLabel(slot) }), "success");

            // Trigger reload of slots so newly booked time immediately appears unavailable
            const docSelect = form.querySelector("#doctor_id");
            if (docSelect) docSelect.dispatchEvent(new Event("change"));
            return;
        }

        // Visit booking
        if (form.id === "visitForm") {
            event.preventDefault();
            const visitor = (form.querySelector("#visitor_name")?.value || "").trim();
            const phone = (form.querySelector("#phone")?.value || "").trim();
            const day = form.querySelector("#date")?.value || "";
            const patRadio = form.querySelector('input[name="patient_id"]:checked');
            const timeRadio = form.querySelector('input[name="visit_time"]:checked');
            const patId = patRadio ? Number(patRadio.value) : 0;
            const slot = timeRadio ? timeRadio.value : "";

            if (!visitor || !phoneOk(phone) || !day || !patId || !slot) {
                showFlash(t("fill_all"), "error");
                return;
            }
            const db = loadDB();
            const pat = patientById(db, patId);
            if (!pat || pat.patient_type === "CRITICAL") {
                showFlash(t("icu_only"), "error");
                return;
            }
            const count = db.visits.filter((v) => Number(v.patient_id) === patId && v.date === day && v.time === slot).length;
            if (count >= MAX_VISITORS_PER_SLOT) {
                showFlash(t("slot_full"), "error");
                return;
            }
            db.visits.push({ patient_id: patId, visitor_name: visitor, phone, date: day, time: slot });
            addLog(db, "VISIT", visitor, `${pat.room} on ${day} at ${slot}`);
            saveDB(db);

            showFlash(t("visit_saved", { date: day, time: timeLabel(slot) }), "success");
            const findBtn = document.getElementById("findPatient");
            if (findBtn) findBtn.click();
        }
    });

    // -----------------------------------------------------
    // 4. Interactive Staff Login & Role-Based Dashboard (/employees/)
    // -----------------------------------------------------
    const loginForm = document.querySelector(".login-form");
    if (loginForm) {
        // Add subtle demo credentials helper right beneath the login card form
        const card = loginForm.closest(".login-card");
        if (card) {
            const note = document.createElement("div");
            note.className = "demo-hint-box";
            note.style.cssText = "margin-top:1.25rem;padding:0.9rem 1rem;border-radius:12px;background:var(--surface-subtle);border:1px solid var(--border);font-size:0.86rem;line-height:1.6;";
            note.innerHTML = LANG === "ar"
                ? `<strong>حسابات تجريبية للمعاينة (كلمة المرور: <code dir="ltr">pass123</code>)</strong><br>
                   المدير العام: <strong class="num">506</strong> · الموارد البشرية: <strong class="num">412</strong> · الصيدلي: <strong class="num">318</strong> · الأطباء: <strong class="num">721</strong>، <strong class="num">731</strong>، <strong class="num">741</strong>`
                : `<strong>Demo preview logins (password: <code>pass123</code>)</strong><br>
                   CEO: <strong class="num">506</strong> · HR: <strong class="num">412</strong> · Pharmacist: <strong class="num">318</strong> · Doctors: <strong class="num">721</strong>, <strong class="num">731</strong>, <strong class="num">741</strong>`;
            card.appendChild(note);
        }

        const loginStageHtml = document.querySelector("#main-content .page-shell")?.outerHTML || "";

        function getLoggedUser(db) {
            const id = Number(sessionStorage.getItem(SESSION_KEY) || "0");
            if (!id) return null;
            const u = empById(db, id);
            if (!u || !u.is_active) {
                sessionStorage.removeItem(SESSION_KEY);
                return null;
            }
            return u;
        }

        function findRebookSlot(db, deptId, excludeEmpId) {
            const others = db.employees.filter((e) => e.is_active && e.role === "DOCTOR" && Number(e.dept_id) === Number(deptId) && e.emp_id !== excludeEmpId);
            if (!others.length) return null;
            for (let off = 1; off <= 30; off++) {
                const day = nextWorkDay(off);
                for (const hm of APPT_SLOTS) {
                    if (isPastSlot(day, hm)) continue;
                    for (const doc of others) {
                        const taken = db.appointments.some((a) => a.status === "BOOKED" && a.doctor_emp_id === doc.emp_id && a.appt_date === day && a.appt_time === hm);
                        if (!taken) return { doctor: doc.emp_id, day, slot: hm };
                    }
                }
            }
            return null;
        }

        function renderDashboard() {
            const db = loadDB();
            const user = getLoggedUser(db);
            const main = document.getElementById("main-content");
            if (!main) return;
            if (!user) {
                const existingShell = main.querySelector(".page-shell");
                if (existingShell && !existingShell.querySelector(".login-form") && loginStageHtml) {
                    existingShell.outerHTML = loginStageHtml;
                    bindLoginForm();
                }
                return;
            }

            const role = user.role;
            const today = isoDate(new Date());
            const canPatients = role === "DOCTOR" || role === "CEO";
            const canHr = role === "HR" || role === "CEO";
            const canPharmacy = role === "PHARMACIST" || role === "CEO";
            const canLog = role === "CEO";

            const sections = [];
            if (canPatients) sections.push(["patients", role === "DOCTOR" ? "my_patients" : "all_patients"]);
            if (canHr) sections.push(["staff", "employees_tab"]);
            if (canPharmacy) sections.push(["pharmacy", "pharmacy_tab"]);
            if (canLog) sections.push(["log", "log_tab"]);
            const hasSections = sections.length > 0;
            sections.push(["password", "pw_title"]);

            const appts = db.appointments
                .filter((a) => {
                    if (role === "CEO") return true;
                    const doc = empById(db, a.doctor_emp_id);
                    return a.doctor_emp_id === user.emp_id || (a.status === "ON_HOLD" && doc && Number(doc.dept_id) === Number(user.dept_id));
                })
                .sort((a, b) => (b.status === "ON_HOLD") - (a.status === "ON_HOLD") || a.appt_date.localeCompare(b.appt_date) || a.appt_time.localeCompare(b.appt_time));

            const treatments = db.treatments
                .filter((trRow) => !trRow.end_date && (role === "CEO" || trRow.emp_id === user.emp_id));

            const activeStaff = db.employees.filter((e) => e.is_active).sort((a, b) => a.emp_id - b.emp_id);
            const resetLabel = LANG === "ar" ? "إعادة ضبط البيانات التجريبية" : "Reset demo data";

            let html = `<div class="page-shell">
                <div class="dash-head">
                    <div>
                        <h1>${esc(t("welcome_user", { name: user.full_name }))}</h1>
                        <p class="muted">
                            ${esc(t("emp_id"))}: <strong class="num">${user.emp_id}</strong>
                            <span class="tag role-${role.toLowerCase()}">${esc(t("role_" + role))}</span>
                        </p>
                    </div>
                    <div style="display:flex;gap:0.6rem;flex-wrap:wrap;align-items:center;">
                        <button type="button" id="demoResetBtn" class="btn btn-outline btn-small">${esc(resetLabel)}</button>
                        <button type="button" id="demoLogoutBtn" class="btn btn-outline">${esc(t("logout"))}</button>
                    </div>
                </div>`;

            if (sections.length > 1) {
                html += `<nav class="section-nav">${sections.map(([id, k]) => `<a href="#${id}">${esc(t(k))}</a>`).join("")}</nav>`;
            }
            if (user.password === DEFAULT_PW) {
                html += `<div class="message error" role="status">${esc(t("pw_default_warning"))} <a href="#password">${esc(t("pw_title"))}</a></div>`;
            }
            if (!hasSections) {
                html += `<div class="surface-panel"><p>${esc(t("staff_no_access"))}</p></div>`;
            }

            if (canPatients) {
                html += `<section id="patients" class="panel">
                    <h2>${esc(t(role === "DOCTOR" ? "my_patients" : "all_patients"))}</h2>
                    <h3>${esc(t("appointments"))}</h3>
                    <div class="table-wrap" tabindex="0"><table><thead><tr>
                        <th>${esc(t("col_patient"))}</th><th>${esc(t("col_phone"))}</th><th>${esc(t("col_date"))}</th><th>${esc(t("col_time"))}</th>
                        ${role === "CEO" ? `<th>${esc(t("col_doctor"))}</th>` : ""}
                        <th>${esc(t("col_specialty"))}</th><th>${esc(t("col_status"))}</th>
                        ${role === "DOCTOR" ? `<th>${esc(t("col_action_doc"))}</th>` : ""}
                    </tr></thead><tbody>`;

                if (!appts.length) {
                    html += `<tr><td colspan="8" class="empty">${esc(t("no_rows"))}</td></tr>`;
                } else {
                    for (const a of appts) {
                        const pat = patientById(db, a.patient_id) || { full_name: "-", phone: "-", patient_type: "OUTPATIENT" };
                        const doc = empById(db, a.doctor_emp_id) || { full_name: "-", dept_id: 0 };
                        const onHold = a.status === "ON_HOLD";
                        const isAdmitted = pat.patient_type === "STABLE" || pat.patient_type === "CRITICAL";
                        html += `<tr class="${a.appt_date < today && !onHold ? "row-past" : ""}">
                            <td><strong>${esc(pat.full_name)}</strong></td>
                            <td class="num"><bdi dir="ltr" class="bidi-ltr">${esc(pat.phone)}</bdi></td>
                            <td class="num">${onHold ? "-" : esc(a.appt_date)}</td>
                            <td class="num">${onHold ? "-" : esc(timeLabel(a.appt_time))}</td>
                            ${role === "CEO" ? `<td>${onHold ? "-" : esc(doc.full_name)}</td>` : ""}
                            <td>${esc(tr(deptName(db, doc.dept_id)))}</td>
                            <td>${onHold ? `<span class="badge badge-amber">${esc(t("on_hold"))}</span>` : (a.appt_date >= today ? `<span class="badge badge-green">${esc(t("upcoming"))}</span>` : `<span class="badge">${esc(t("past"))}</span>`)}</td>`;
                        if (role === "DOCTOR") {
                            html += `<td>`;
                            if (isAdmitted) {
                                html += `<span class="badge">${esc(t("admitted_tag"))}</span>`;
                            } else if (!onHold && a.doctor_emp_id === user.emp_id) {
                                html += `<details class="admit-box"><summary class="btn btn-outline btn-small">${esc(t("admit"))}</summary>
                                    <form class="admit-form demo-admit-form" data-appt-id="${a.appointment_id}">
                                        <label>${esc(t("admit_as"))}</label>
                                        <select name="patient_type"><option value="STABLE">${esc(t("stable"))} (${esc(t("room_ward"))})</option><option value="CRITICAL">${esc(t("critical"))} (${esc(t("room_icu"))})</option></select>
                                        <label>${esc(t("room_label"))}</label>
                                        <input type="text" name="room" required maxlength="50" placeholder="Ward A-14" dir="ltr">
                                        <button type="submit" class="btn btn-primary btn-small">${esc(t("admit_btn"))}</button>
                                    </form></details>`;
                            }
                            html += `</td>`;
                        }
                        html += `</tr>`;
                    }
                }
                html += `</tbody></table></div><h3>${esc(t("admitted"))}</h3>
                    <div class="table-wrap" tabindex="0"><table><thead><tr>
                        <th>${esc(t("col_patient"))}</th><th>${esc(t("col_type"))}</th><th>${esc(t("col_room"))}</th><th>${esc(t("col_since"))}</th>
                        ${role === "CEO" ? `<th>${esc(t("col_doctor"))}</th>` : ""}
                        ${role === "DOCTOR" ? `<th>${esc(t("col_action_doc"))}</th>` : ""}
                    </tr></thead><tbody>`;

                if (!treatments.length) {
                    html += `<tr><td colspan="5" class="empty">${esc(t("no_rows"))}</td></tr>`;
                } else {
                    for (const trRow of treatments) {
                        const pat = patientById(db, trRow.patient_id);
                        const doc = empById(db, trRow.emp_id);
                        if (!pat) continue;
                        html += `<tr>
                            <td><strong>${esc(pat.full_name)}</strong></td>
                            <td><span class="badge ${pat.patient_type === "CRITICAL" ? "badge-red" : "badge-green"}">${esc(t(pat.patient_type === "CRITICAL" ? "critical" : "stable"))}</span></td>
                            <td class="num">${esc(pat.room || "-")}</td>
                            <td class="num">${esc(trRow.start_date)}</td>
                            ${role === "CEO" ? `<td>${esc(doc ? doc.full_name : "-")}</td>` : ""}
                            ${role === "DOCTOR" ? `<td><button type="button" class="btn btn-outline btn-small demo-discharge-btn" data-pat-id="${pat.patient_id}" data-pat-name="${esc(pat.full_name)}">${esc(t("discharge"))}</button></td>` : ""}
                        </tr>`;
                    }
                }
                html += `</tbody></table></div></section>`;
            }

            if (canHr) {
                const hireKinds = ["DOCTOR", "MEDICAL", "PHARMACIST", "HR", "STAFF"];
                html += `<section id="staff" class="panel"><h2>${esc(t("employees_tab"))}</h2>
                    <div class="subbox"><h3>${esc(t("hire_title"))}</h3>
                    <form class="inline-form" id="demoHireForm">
                        <div><label>${esc(t("col_name"))}</label><input type="text" name="name" required></div>
                        <div><label>${esc(t("hire_type"))}</label><select name="hire_type" required>${hireKinds.map((k) => `<option value="${k}">${esc(t("type_" + k))}</option>`).join("")}</select></div>
                        <div><label>${esc(t("job_title_spec"))}</label><input type="text" name="job_title" required></div>
                        <div><label>${esc(t("col_dept"))}</label><select name="dept_id" required><option value="">${esc(t("choose"))}</option>${db.departments.map((d) => `<option value="${d.dept_id}">${esc(tr(d.name))}</option>`).join("")}</select></div>
                        <div><label>${esc(t("col_phone"))}</label><input type="tel" name="phone" dir="ltr"></div>
                        <div><button type="submit" class="btn btn-primary">${esc(t("hire_btn"))}</button></div>
                    </form></div>
                    <div class="table-wrap" tabindex="0"><table><thead><tr>
                        <th>${esc(t("col_id"))}</th><th>${esc(t("col_name"))}</th><th>${esc(t("col_job"))}</th><th>${esc(t("col_dept"))}</th><th>${esc(t("col_role"))}</th><th>${esc(t("col_phone"))}</th><th>${esc(t("col_action"))}</th>
                    </tr></thead><tbody>
                    ${activeStaff.map((e) => `<tr>
                        <td class="num">${e.emp_id}</td>
                        <td><strong>${esc(e.full_name)}</strong></td>
                        <td>${esc(tr(e.job_title))}</td>
                        <td>${esc(tr(deptName(db, e.dept_id)))}</td>
                        <td><span class="tag role-${e.role.toLowerCase()}">${esc(t("role_" + e.role))}</span></td>
                        <td class="num"><bdi dir="ltr" class="bidi-ltr">${esc(e.phone || "-")}</bdi></td>
                        <td>${e.role === "CEO" ? `<span class="muted">${esc(t("protected"))}</span>` : (e.emp_id === user.emp_id ? `<span class="muted">${esc(t("you"))}</span>` : `<button type="button" class="btn btn-danger demo-kick-btn" data-emp-id="${e.emp_id}" data-emp-name="${esc(e.full_name)}">${esc(t("kick"))}</button>`)}</td>
                    </tr>`).join("")}
                    </tbody></table></div></section>`;
            }

            if (canPharmacy) {
                html += `<section id="pharmacy" class="panel"><h2>${esc(t("pharmacy_tab"))}</h2>
                    <h3>${esc(t("prescriptions"))}</h3>
                    <div class="table-wrap" tabindex="0"><table><thead><tr>
                        <th>${esc(t("col_when"))}</th><th>${esc(t("col_patient"))}</th><th>${esc(t("col_med"))}</th><th>${esc(t("col_qty"))}</th><th>${esc(t("col_pharmacy"))}</th>
                    </tr></thead><tbody>
                    ${db.prescriptions.map((p) => `<tr><td class="num">${esc(p.dispensed_at)}</td><td><strong>${esc(p.patient)}</strong></td><td>${esc(p.medication)}</td><td class="num">${p.quantity}</td><td>${esc(tr(p.pharmacy))}</td></tr>`).join("")}
                    </tbody></table></div>
                    <h3>${esc(t("stock_title"))}</h3>
                    <div class="table-wrap" tabindex="0"><table><thead><tr>
                        <th>${esc(t("col_med"))}</th>
                        ${db.warehouses.map((w) => `<th>${esc(w.location)}${w.warehouse_id === db.pharmacy_wh ? `<br><small>(${esc(t("pharmacy_stock"))})</small>` : ""}</th>`).join("")}
                        <th>${esc(t("col_total"))}</th><th>${esc(t("col_status"))}</th>
                    </tr></thead><tbody>
                    ${db.stock.map((s) => {
                        const inPh = s.per_wh[0] || 0;
                        const total = s.per_wh.reduce((a, b) => a + b, 0);
                        const st = inPh >= 50 ? "st_in" : (inPh > 0 ? "st_low" : (total > 0 ? "st_wh" : "st_out"));
                        const cls = st === "st_in" ? "badge-green" : (st === "st_out" ? "badge-red" : "badge-amber");
                        return `<tr><td><strong>${esc(s.name)}</strong></td>${s.per_wh.map((q) => `<td class="num">${q}</td>`).join("")}<td class="num"><strong>${total}</strong></td><td><span class="badge ${cls}">${esc(t(st))}</span></td></tr>`;
                    }).join("")}
                    </tbody></table></div></section>`;
            }

            if (canLog) {
                html += `<section id="log" class="panel"><h2>${esc(t("log_tab"))}</h2>
                    <div class="table-wrap" tabindex="0"><table><thead><tr>
                        <th>${esc(t("col_when"))}</th><th>${esc(t("col_event"))}</th><th>${esc(t("col_who"))}</th><th>${esc(t("col_details"))}</th><th>${esc(t("col_ip"))}</th>
                    </tr></thead><tbody>
                    ${db.log.map((row) => `<tr>
                        <td class="num">${esc(row.created_at)}</td>
                        <td><span class="badge ev-${row.event_type.toLowerCase()}">${esc(t("ev_" + row.event_type))}</span></td>
                        <td><strong>${esc(row.actor_name)}</strong></td>
                        <td dir="auto">${esc(row.details)}</td>
                        <td class="num"><bdi dir="ltr" class="bidi-ltr">${esc(row.ip_address)}</bdi></td>
                    </tr>`).join("")}
                    </tbody></table></div></section>`;
            }

            html += `<section id="password" class="panel"><h2>${esc(t("pw_title"))}</h2>
                <form class="pw-form" id="demoPwForm">
                    <div class="field"><label>${esc(t("pw_current"))}</label><input type="password" name="current_password" required dir="ltr"></div>
                    <div class="field"><label>${esc(t("pw_new"))}</label><span class="hint">${esc(t("pw_hint", { n: MIN_PW }))}</span><input type="password" name="new_password" minlength="${MIN_PW}" required dir="ltr"></div>
                    <div class="field"><label>${esc(t("pw_confirm"))}</label><input type="password" name="confirm_password" minlength="${MIN_PW}" required dir="ltr"></div>
                    <button type="submit" class="btn btn-primary">${esc(t("pw_btn"))}</button>
                </form></section></div>`;

            const shell = main.querySelector(".page-shell");
            if (shell) shell.outerHTML = html;
            bindDashboardActions();
        }

        function bindDashboardActions() {
            document.getElementById("demoLogoutBtn")?.addEventListener("click", () => {
                const db = loadDB();
                const u = getLoggedUser(db);
                if (u) {
                    addLog(db, "LOGOUT", u.full_name, u.role);
                    saveDB(db);
                }
                sessionStorage.removeItem(SESSION_KEY);
                renderDashboard();
                showFlash(t("logged_out"), "success");
            });

            document.getElementById("demoResetBtn")?.addEventListener("click", () => {
                localStorage.removeItem(STORAGE_KEY);
                sessionStorage.removeItem(SESSION_KEY);
                loadDB();
                renderDashboard();
                showFlash(LANG === "ar" ? "تمت إعادة ضبط البيانات التجريبية بنجاح." : "Demo data has been reset.", "success");
            });

            document.querySelectorAll(".demo-admit-form").forEach((form) => {
                form.addEventListener("submit", (e) => {
                    e.preventDefault();
                    const db = loadDB();
                    const u = getLoggedUser(db);
                    const apptId = Number(form.dataset.apptId);
                    const pType = form.querySelector('[name="patient_type"]').value;
                    const room = form.querySelector('[name="room"]').value.trim();
                    const appt = db.appointments.find((a) => a.appointment_id === apptId);
                    const pat = appt && patientById(db, appt.patient_id);
                    if (!pat || !room) return;
                    if (pType === "CRITICAL" && db.patients.some((p) => p.patient_type === "CRITICAL" && p.room && p.room.toLowerCase() === room.toLowerCase())) {
                        showFlash(t("icu_taken", { bed: room }), "error");
                        return;
                    }
                    pat.patient_type = pType;
                    pat.room = room;
                    db.treatments.push({ patient_id: pat.patient_id, emp_id: u.emp_id, start_date: isoDate(new Date()), end_date: null });
                    addLog(db, "ADMIT", u.full_name, `${pat.full_name} -> ${room}`);
                    saveDB(db);
                    renderDashboard();
                    showFlash(t("admitted_ok", { name: pat.full_name, room }), "success");
                });
            });

            document.querySelectorAll(".demo-discharge-btn").forEach((btn) => {
                btn.addEventListener("click", () => {
                    const patId = Number(btn.dataset.patId);
                    const patName = btn.dataset.patName;
                    if (!window.confirm(t("confirm_discharge", { name: patName }))) return;
                    const db = loadDB();
                    const u = getLoggedUser(db);
                    const pat = patientById(db, patId);
                    if (!pat) return;
                    pat.patient_type = "OUTPATIENT";
                    pat.room = null;
                    db.treatments.forEach((trRow) => {
                        if (trRow.patient_id === patId && !trRow.end_date) trRow.end_date = isoDate(new Date());
                    });
                    addLog(db, "DISCHARGE", u.full_name, pat.full_name);
                    saveDB(db);
                    renderDashboard();
                    showFlash(t("discharged_ok", { name: pat.full_name }), "success");
                });
            });

            document.getElementById("demoHireForm")?.addEventListener("submit", (e) => {
                e.preventDefault();
                const f = e.target;
                const name = f.name.value.trim();
                const hireType = f.hire_type.value;
                const jobTitle = f.job_title.value.trim();
                const deptId = Number(f.dept_id.value);
                const phone = f.phone.value.trim();
                if (!name || !jobTitle || !deptId) return;
                const roleMap = { DOCTOR: ["MEDICAL", "DOCTOR"], MEDICAL: ["MEDICAL", "STAFF"], PHARMACIST: ["NON_MEDICAL", "PHARMACIST"], HR: ["NON_MEDICAL", "HR"], STAFF: ["NON_MEDICAL", "STAFF"] };
                const [empType, role] = roleMap[hireType] || ["NON_MEDICAL", "STAFF"];
                const db = loadDB();
                const u = getLoggedUser(db);
                const newId = db.nextEmpId++;
                db.employees.push({ emp_id: newId, full_name: name, dept_id: deptId, emp_type: empType, role, job_title: jobTitle, phone: phone || `05${String(newId).padStart(8, "0")}`, password: DEFAULT_PW, is_active: 1 });
                addLog(db, "HIRE", u.full_name, `${name} (ID ${newId})`);
                saveDB(db);
                renderDashboard();
                showFlash(t("hired", { name, id: newId, pw: DEFAULT_PW }), "success");
            });

            document.querySelectorAll(".demo-kick-btn").forEach((btn) => {
                btn.addEventListener("click", () => {
                    const empId = Number(btn.dataset.empId);
                    const empName = btn.dataset.empName;
                    if (!window.confirm(t("confirm_kick", { name: empName }))) return;
                    const db = loadDB();
                    const u = getLoggedUser(db);
                    const target = empById(db, empId);
                    if (!target || target.role === "CEO" || target.emp_id === u.emp_id) return;
                    target.is_active = 0;
                    const today = isoDate(new Date());
                    db.appointments.forEach((a) => {
                        if (a.doctor_emp_id === empId && a.status === "BOOKED" && a.appt_date >= today) {
                            const next = findRebookSlot(db, target.dept_id, empId);
                            if (next) {
                                a.doctor_emp_id = next.doctor;
                                a.appt_date = next.day;
                                a.appt_time = next.slot;
                            } else {
                                a.status = "ON_HOLD";
                            }
                        }
                    });
                    addLog(db, "KICK", u.full_name, `${target.full_name} (ID ${empId})`);
                    saveDB(db);
                    renderDashboard();
                    showFlash(t("kicked", { name: target.full_name }), "success");
                });
            });

            document.getElementById("demoPwForm")?.addEventListener("submit", (e) => {
                e.preventDefault();
                const f = e.target;
                const cur = f.current_password.value;
                const nw = f.new_password.value;
                const cf = f.confirm_password.value;
                const db = loadDB();
                const u = getLoggedUser(db);
                if (cur !== u.password) {
                    showFlash(t("pw_wrong_current"), "error");
                    return;
                }
                if (nw.length < MIN_PW) {
                    showFlash(t("pw_too_short", { n: MIN_PW }), "error");
                    return;
                }
                if (nw === DEFAULT_PW) {
                    showFlash(t("pw_not_default"), "error");
                    return;
                }
                if (nw !== cf) {
                    showFlash(t("pw_mismatch"), "error");
                    return;
                }
                u.password = nw;
                addLog(db, "PASSWORD", u.full_name, "changed password");
                saveDB(db);
                renderDashboard();
                showFlash(t("pw_changed"), "success");
            });
        }

        function bindLoginForm() {
            const lf = document.querySelector(".login-form");
            if (!lf) return;
            lf.addEventListener("submit", (e) => {
                e.preventDefault();
                const id = Number((lf.querySelector("#emp_id")?.value || "").trim());
                const pw = lf.querySelector("#password")?.value || "";
                const db = loadDB();
                const user = empById(db, id);
                if (!user || !user.is_active || user.password !== pw) {
                    addLog(db, "LOGIN_FAILED", `ID ${id}`, "");
                    saveDB(db);
                    showFlash(t("login_failed"), "error");
                    return;
                }
                sessionStorage.setItem(SESSION_KEY, String(user.emp_id));
                addLog(db, "LOGIN", user.full_name, user.role);
                saveDB(db);
                renderDashboard();
            });
        }

        bindLoginForm();
        if (sessionStorage.getItem(SESSION_KEY)) {
            renderDashboard();
        }
    }
})();
