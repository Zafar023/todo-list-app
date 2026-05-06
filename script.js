/* ============================ script.js ============================ */

/* =========================================================
   JSONBIN API — облачное хранилище задач
========================================================= */
var BIN_ID  = "69fb8cc7250b1311c312a27b";
var API_KEY = "$2a$10$xQUEmG8jt5Dg9SMwsrpTq.43AEC0aMrSXHaZm0hcPI2NBSybYzALG";
var API_URL = "https://api.jsonbin.io/v3/b/" + BIN_ID;
var HEADERS = {
    "Content-Type": "application/json",
    "X-Master-Key": API_KEY
};

/* =========================================================
   ЭЛЕМЕНТЫ СТРАНИЦЫ
========================================================= */
var taskInput         = document.getElementById("taskInput");
var priorityInput     = document.getElementById("priority");
var deadlineInput     = document.getElementById("deadline");
var tagInput          = document.getElementById("tag");
var addTaskBtn        = document.getElementById("addTaskBtn");
var taskList          = document.getElementById("taskList");
var taskCount         = document.getElementById("taskCount");
var clearCompletedBtn = document.getElementById("clearCompleted");
var clearArchiveBtn   = document.getElementById("clearArchiveBtn");
var pageTitle         = document.getElementById("pageTitle");
var pageSubtitle      = document.getElementById("pageSubtitle");
var hamburger         = document.getElementById("hamburger");
var sidebar           = document.getElementById("sidebar");
var overlay           = document.getElementById("overlay");

/* =========================================================
   МАССИВ ЗАДАЧ
========================================================= */
var tasks = [];

/* =========================================================
   ДАННЫЕ РАЗДЕЛОВ МЕНЮ
========================================================= */
var sectionData = {
    incoming: { title: "Планировщик задач", subtitle: "Добавляйте, выполняйте и удаляйте задачи" },
    today:    { title: "Сегодня",           subtitle: "Задачи на сегодняшний день" },
    plans:    { title: "Планы",             subtitle: "Задачи на будущее" },
    calendar: { title: "Календарь",         subtitle: "Задачи по датам" },
    projects: { title: "Проекты",           subtitle: "Задачи по тегам и проектам" },
    archive:  { title: "Архив",             subtitle: "Выполненные задачи" }
};

/* =========================================================
   ЦВЕТА ПРИОРИТЕТОВ
========================================================= */
var priorityColors = {
    "Высокий": "#ff6b6b",
    "Средний":  "#ffa94d",
    "Низкий":   "#5b8dee"
};

/* Создаёт HTML бейджика */
function badge(text, color) {
    color = color || "#5b8dee";
    return "<span style='background:" + color + "20; color:" + color + "; padding:2px 9px; border-radius:20px; font-size:0.74rem; font-weight:700; display:inline-block; margin-right:4px;'>" + text + "</span>";
}

/* Форматирует дату YYYY-MM-DD → ДД.ММ.ГГГГ */
function formatDate(str) {
    if (!str) return "";
    var p = str.split("-");
    return p[2] + "." + p[1] + "." + p[0];
}

/* Пустая карточка с PNG иконкой */
function emptyCard(iconSrc, title, desc) {
    return "<div class='empty-card'><img src='" + iconSrc + "' class='empty-icon' alt=''><h3>" + title + "</h3><p>" + desc + "</p></div>";
}

/* Строка задачи для групповых разделов */
function taskRow(task) {
    var color  = priorityColors[task.priority] || "#5b8dee";
    var strike = task.completed ? "text-decoration:line-through; color:#8492a6;" : "";
    return "<div class='group-task" + (task.completed ? " completed" : "") + "'>" +
        "<span class='task-text' style='" + strike + "'>" + task.text + "</span>" +
        "<span class='task-date'>" +
            badge("★ " + task.priority, color) +
            (task.deadline ? badge("📅 " + formatDate(task.deadline)) : "") +
        "</span>" +
        "</div>";
}

/* =========================================================
   ГАМБУРГЕР МЕНЮ
========================================================= */
hamburger.addEventListener("click", function() {
    sidebar.classList.toggle("open");
    overlay.classList.toggle("active");
});

overlay.addEventListener("click", function() {
    sidebar.classList.remove("open");
    overlay.classList.remove("active");
});

/* =========================================================
   НАВИГАЦИЯ ПО РАЗДЕЛАМ
========================================================= */
function navigateTo(section) {

    /* Скрываем все разделы */
    document.querySelectorAll("[data-page]").forEach(function(el) {
        el.style.display = "none";
    });

    /* Показываем нужный */
    var page = document.querySelector("[data-page='" + section + "']");
    if (page) page.style.display = "block";

    /* Убираем active у всех пунктов меню */
    document.querySelectorAll(".sidebar li").forEach(function(li) {
        li.classList.remove("active");
    });

    /* Добавляем active нужному */
    var menuItem = document.querySelector(".sidebar li[data-section='" + section + "']");
    if (menuItem) menuItem.classList.add("active");

    /* Меняем заголовок */
    if (sectionData[section]) {
        pageTitle.textContent    = sectionData[section].title;
        pageSubtitle.textContent = sectionData[section].subtitle;
    }

    /* Закрываем меню на телефоне */
    sidebar.classList.remove("open");
    overlay.classList.remove("active");

    /* Обновляем содержимое раздела */
    if (section === "today")    renderToday();
    if (section === "plans")    renderPlans();
    if (section === "calendar") renderCalendar();
    if (section === "projects") renderProjects();
    if (section === "archive")  renderArchive();
}

/* Вешаем клики на пункты меню */
document.querySelectorAll(".sidebar li").forEach(function(li) {
    li.addEventListener("click", function() {
        var section = li.getAttribute("data-section");
        if (section) navigateTo(section);
    });
});


/* =========================================================
   ВХОДЯЩИЕ — отрисовка активных задач
========================================================= */
function renderTasks() {
    taskList.innerHTML = "";

    /* Только невыполненные */
    var active = tasks.filter(function(t) { return !t.completed; });

    if (active.length === 0) {
        taskList.innerHTML = "<li style='padding:16px 18px; color:#8492a6; font-weight:700; background:white; border-radius:16px; box-shadow:0 4px 20px rgba(91,141,238,0.10); display:flex; align-items:center; gap:10px;'><img src=\"zadacha.png\" style='width:24px; opacity:0.4;'>Задач пока нет. Добавьте первую!</li>";
        taskCount.textContent = "Всего задач: 0";
        return;
    }

    tasks.forEach(function(task, index) {
        if (task.completed) return;

        var li = document.createElement("li");
        li.className = "task-item";

        var color = priorityColors[task.priority] || "#5b8dee";
        var meta  = badge("★ " + task.priority, color);
        if (task.deadline) meta += badge("📅 " + formatDate(task.deadline));
        if (task.tag)      meta += badge("🏷 " + task.tag);

        var info = document.createElement("div");
        info.className = "task-info";
        info.innerHTML = "<strong>" + task.text + "</strong>" +
                         "<div class='task-meta' style='margin-top:5px;'>" + meta + "</div>";

        var actions = document.createElement("div");
        actions.className = "task-actions";

        /* -----------------------------------------------
           КНОПКА ВЫПОЛНИТЬ — galochka.png
        ----------------------------------------------- */
        var completeBtn = document.createElement("button");
        completeBtn.className = "complete-btn";
        completeBtn.title     = "Отметить выполненной";
        completeBtn.innerHTML = "<img src='galochka.png' alt='✓'> Готово";

        (function(i) {
            completeBtn.addEventListener("click", async function() {
                /*
                    Задача переходит в архив:
                    completed = true
                    Она исчезнет из Входящих
                    и появится в Архиве
                */
                tasks[i].completed = true;
                await saveTasks();
                renderTasks();
            });
        })(index);

        /* -----------------------------------------------
           КНОПКА УДАЛИТЬ — krestiq.png
        ----------------------------------------------- */
        var deleteBtn = document.createElement("button");
        deleteBtn.className = "delete-btn";
        deleteBtn.title     = "Удалить задачу";
        deleteBtn.innerHTML = "<img src='krestiq.png' alt='×'> Удалить";

        (function(i) {
            deleteBtn.addEventListener("click", async function() {
                /* Полностью удаляем задачу из массива */
                tasks.splice(i, 1);
                await saveTasks();
                renderTasks();
            });
        })(index);

        actions.appendChild(completeBtn);
        actions.appendChild(deleteBtn);
        li.appendChild(info);
        li.appendChild(actions);
        taskList.appendChild(li);
    });

    var activeCount = tasks.filter(function(t) { return !t.completed; }).length;
    taskCount.textContent = "Всего задач: " + activeCount;
}


/* =========================================================
   СЕГОДНЯ — задачи с дедлайном = сегодня
========================================================= */
function renderToday() {
    var container = document.getElementById("todayList");
    container.innerHTML = "";

    /* Сегодняшняя дата в формате YYYY-MM-DD */
    var today = new Date().toISOString().split("T")[0];

    var list = tasks.filter(function(t) {
        return t.deadline === today && !t.completed;
    });

    if (list.length === 0) {
        container.innerHTML = emptyCard("kalendar.png", "На сегодня задач нет",
            "Добавьте задачу с дедлайном на сегодня во «Входящих»");
        return;
    }

    var card = document.createElement("div");
    card.className = "group-card";
    card.innerHTML = "<div class='group-title'><img src='kalendar.png' class='group-icon' alt=''>Сегодня — " + formatDate(today) + " (" + list.length + " задач)</div>";
    list.forEach(function(t) { card.innerHTML += taskRow(t); });
    container.appendChild(card);
}


/* =========================================================
   ПЛАНЫ — задачи с будущей датой
========================================================= */
function renderPlans() {
    var container = document.getElementById("plansList");
    container.innerHTML = "";

    var today = new Date().toISOString().split("T")[0];
    var list  = tasks.filter(function(t) {
        return t.deadline && t.deadline > today && !t.completed;
    });

    if (list.length === 0) {
        container.innerHTML = emptyCard("Pisat.png", "Планов пока нет",
            "Добавьте задачу с будущей датой во «Входящих»");
        return;
    }

    list.sort(function(a, b) { return a.deadline.localeCompare(b.deadline); });

    /* Группируем по дате */
    var groups = {};
    list.forEach(function(t) {
        if (!groups[t.deadline]) groups[t.deadline] = [];
        groups[t.deadline].push(t);
    });

    Object.keys(groups).forEach(function(date) {
        var card = document.createElement("div");
        card.className = "group-card";
        card.innerHTML = "<div class='group-title'><img src='Pisat.png' class='group-icon' alt=''>📅 " +
                         formatDate(date) + " — " + groups[date].length + " задач</div>";
        groups[date].forEach(function(t) { card.innerHTML += taskRow(t); });
        container.appendChild(card);
    });
}


/* =========================================================
   КАЛЕНДАРЬ — все задачи с датами по дням
========================================================= */
function renderCalendar() {
    var container = document.getElementById("calendarList");
    container.innerHTML = "";

    var list = tasks.filter(function(t) { return t.deadline; });

    if (list.length === 0) {
        container.innerHTML = emptyCard("kalendar.png", "Нет задач с датами",
            "Добавьте задачи с дедлайнами во «Входящих»");
        return;
    }

    list.sort(function(a, b) { return a.deadline.localeCompare(b.deadline); });

    var groups = {};
    list.forEach(function(t) {
        if (!groups[t.deadline]) groups[t.deadline] = [];
        groups[t.deadline].push(t);
    });

    Object.keys(groups).forEach(function(date) {
        var card = document.createElement("div");
        card.className = "group-card";
        card.innerHTML = "<div class='group-title'><img src='kalendar.png' class='group-icon' alt=''>🗓 " +
                         formatDate(date) + " — " + groups[date].length + " задач</div>";
        groups[date].forEach(function(t) { card.innerHTML += taskRow(t); });
        container.appendChild(card);
    });
}


/* =========================================================
   ПРОЕКТЫ — задачи сгруппированные по тегу
========================================================= */
function renderProjects() {
    var container = document.getElementById("projectsList");
    container.innerHTML = "";

    var list = tasks.filter(function(t) { return t.tag && !t.completed; });

    if (list.length === 0) {
        container.innerHTML = emptyCard("proeckt.png", "Проектов пока нет",
            "Добавьте задачу с тегом (Учёба, Работа, Личное) во «Входящих»");
        return;
    }

    var groups = {};
    list.forEach(function(t) {
        if (!groups[t.tag]) groups[t.tag] = [];
        groups[t.tag].push(t);
    });

    Object.keys(groups).forEach(function(tag) {
        var card = document.createElement("div");
        card.className = "group-card";
        card.innerHTML = "<div class='group-title'><img src='proeckt.png' class='group-icon' alt=''>🏷 " +
                         tag + " — " + groups[tag].length + " задач</div>";
        groups[tag].forEach(function(t) { card.innerHTML += taskRow(t); });
        container.appendChild(card);
    });
}


/* =========================================================
   АРХИВ — все выполненные задачи
========================================================= */
function renderArchive() {
    var container = document.getElementById("archiveList");
    container.innerHTML = "";

    var done = tasks.filter(function(t) { return t.completed; });

    if (done.length === 0) {
        container.innerHTML = emptyCard("arhiv.png", "Архив пуст",
            "Выполните задачу нажав «Готово» — она появится здесь");
        return;
    }

    var card = document.createElement("div");
    card.className = "group-card";
    card.innerHTML = "<div class='group-title'><img src='arhiv.png' class='group-icon' alt=''>✅ Выполнено: " +
                     done.length + " задач</div>";
    done.forEach(function(t) { card.innerHTML += taskRow(t); });
    container.appendChild(card);
}


/* =========================================================
   JSONBIN: ЗАГРУЗКА
========================================================= */
async function loadTasks() {
    taskList.innerHTML = "<li style='padding:16px 18px; color:#8492a6; font-weight:700; display:flex; align-items:center; gap:8px;'><img src=\"logo.png\" style='width:20px; opacity:0.5; animation: spin 1s linear infinite;'>Загрузка задач...</li>";
    try {
        var res  = await fetch(API_URL, { headers: HEADERS });
        var data = await res.json();
        tasks = (data.record || []).filter(function(t) { return !t.init; });
    } catch(e) {
        tasks = [];
        console.log("Ошибка загрузки:", e);
    }
    renderTasks();
}


/* =========================================================
   JSONBIN: СОХРАНЕНИЕ
========================================================= */
async function saveTasks() {
    try {
        await fetch(API_URL, {
            method:  "PUT",
            headers: HEADERS,
            body:    JSON.stringify(tasks)
        });
    } catch(e) {
        console.log("Ошибка сохранения:", e);
    }
}


/* =========================================================
   ДОБАВЛЕНИЕ ЗАДАЧИ
========================================================= */
async function addTask() {
    var text = taskInput.value.trim();
    if (!text) { alert("Введите задачу!"); return; }

    tasks.push({
        text:      text,
        priority:  priorityInput.value,
        deadline:  deadlineInput.value,
        tag:       tagInput.value.trim(),
        completed: false
    });

    await saveTasks();

    taskInput.value     = "";
    deadlineInput.value = "";
    tagInput.value      = "";

    renderTasks();
}

addTaskBtn.addEventListener("click", addTask);

taskInput.addEventListener("keydown", function(e) {
    if (e.key === "Enter") addTask();
});


/* =========================================================
   УДАЛИТЬ ВЫПОЛНЕННЫЕ (Входящие)
   
   Удаляет из массива tasks все completed:true
   и сохраняет в JSONBin
========================================================= */
clearCompletedBtn.addEventListener("click", async function() {
    var count = tasks.filter(function(t) { return t.completed; }).length;
    if (count === 0) { alert("Нет выполненных задач!"); return; }
    if (!confirm("Удалить " + count + " выполненных задач из облака?")) return;

    tasks = tasks.filter(function(t) { return !t.completed; });
    await saveTasks();
    renderTasks();
});


/* =========================================================
   ОЧИСТИТЬ АРХИВ — krestiq.png кнопка в разделе Архив
   
   Полностью удаляет все выполненные задачи из JSONBin
========================================================= */
clearArchiveBtn.addEventListener("click", async function() {
    var done = tasks.filter(function(t) { return t.completed; });
    if (done.length === 0) { alert("Архив уже пуст!"); return; }
    if (!confirm("Удалить все " + done.length + " задач из архива навсегда?")) return;

    /* Оставляем только невыполненные */
    tasks = tasks.filter(function(t) { return !t.completed; });
    await saveTasks();

    /* Обновляем вид архива */
    renderArchive();
    alert("Архив очищен!");
});


/* =========================================================
   ЗАПУСК — загружаем задачи из JSONBin
========================================================= */
loadTasks();