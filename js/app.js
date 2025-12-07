// -----------------------------------------------------------------------------------
// 1. استيراد وظائف قاعدة البيانات وتخزين Pomodoro
// -----------------------------------------------------------------------------------

import { 
    initDB, 
    addTaskToDB, 
    getAllTasks, 
    updateTaskCompletion, 
    deleteTaskFromDB, 
    updateTaskDueDate,
    savePomodoroState, 
    getPomodoroState  
} from './db.js';

// -----------------------------------------------------------------------------------
// 2. تعريف عناصر DOM والمتغيرات العامة
// -----------------------------------------------------------------------------------

const taskForm = document.getElementById('task-form');
const taskTitleInput = document.getElementById('task-title');
const taskDueDateInput = document.getElementById('task-due-date');
const taskCategorySelect = document.getElementById('task-category');
const taskList = document.getElementById('task-list');

// عناصر التقويم المصغر (Dashboard)
const fullCalendarTriggerBtn = document.getElementById('full-calendar-trigger-btn'); 
const calendarGrid = document.getElementById('calendar-grid');
const currentMonthDisplay = document.getElementById('current-month-display');
const prevMonthBtn = document.getElementById('prev-month-btn');
const nextMonthBtn = document.getElementById('next-month-btn');
let currentCalendarDate = new Date(); 
let allTasks = []; 

// عناصر الإحصائيات
const dailyCompletionRing = document.getElementById('daily-completion-ring');
const dailyCompletionValue = document.getElementById('daily-completion-value');
const weeklyCompletionBar = document.getElementById('weekly-completion-bar');
const weeklyTasksCompletedSpan = document.getElementById('weekly-tasks-completed');
const weeklyTasksTotalSpan = document.getElementById('weekly-tasks-total');

// عناصر Pomodoro
const pomodoroTimerDisplay = document.getElementById('pomodoro-timer');
const timerStatusDisplay = document.getElementById('timer-status');
const startPauseBtn = document.getElementById('start-pause-btn');
const resetBtn = document.getElementById('reset-btn');
const sessionTypeBtns = document.querySelectorAll('.session-type-btn');
const pomodoroProgressRing = document.getElementById('pomodoro-progress-ring');
const circumference = 314.15; // 2 * PI * 50 (تم التحديث ليتناسب مع index.html)

let timer;
let timeLeft = 25 * 60; 
let isRunning = false;
let currentSessionType = 'عمل'; 
let pomodoroDuration = 25 * 60;

// عناصر التقويم الكامل
const dashboardView = document.getElementById('dashboard-view'); 
const fullCalendarView = document.getElementById('full-calendar-view'); 
const backToDashboardBtn = document.getElementById('back-to-dashboard-btn');
const fullCalendarGrid = document.getElementById('full-calendar-grid');
const fullCalendarMonthDisplay = document.getElementById('full-calendar-month-display');
const calendarPrevBtn = document.getElementById('calendar-prev-btn');
const calendarNextBtn = document.getElementById('calendar-next-btn');
const viewButtons = document.querySelectorAll('.view-btn');

let currentFullCalendarDate = new Date();
let currentView = 'month'; 

// عناصر الصوت 🎶 (جديد)
const startFocusSound = document.getElementById('start-focus-sound');
const startBreakSound = document.getElementById('start-break-sound');
const taskCompleteSound = document.getElementById('task-complete-sound');
const taskAddSound = document.getElementById('task-add-sound');
const sessionEndSound = document.getElementById('session-end-sound');


// -----------------------------------------------------------------------------------
// 3. دالة مساعدة لتشغيل الصوت 📢 (جديد)
// -----------------------------------------------------------------------------------

function playSound(audioElement) {
    if (audioElement) {
        // تأكد من إعادة الصوت إلى البداية إذا كان يعمل
        audioElement.currentTime = 0; 
        audioElement.play().catch(error => {
            // هذا يحدث إذا لم يسمح المتصفح بالتشغيل التلقائي
            console.warn("فشل تشغيل الصوت، ربما يتطلب تفاعل المستخدم أولاً.", error);
        });
    }
}

// -----------------------------------------------------------------------------------
// 4. إدارة الانتقالات الناعمة (View Switching)
// -----------------------------------------------------------------------------------

function switchToFullCalendar() {
    dashboardView.classList.add('fade-out'); 
    
    setTimeout(() => {
        dashboardView.classList.add('hidden');
        fullCalendarView.classList.remove('hidden');
        fullCalendarView.classList.add('fade-in'); 
        renderFullCalendar(); 
    }, 300); 
}

function switchToDashboard() {
    fullCalendarView.classList.add('fade-out');
    
    setTimeout(() => {
        fullCalendarView.classList.add('hidden');
        dashboardView.classList.remove('hidden', 'fade-out');
        fullCalendarView.classList.remove('fade-out');
        loadTasks(); 
    }, 300);
}

backToDashboardBtn.addEventListener('click', switchToDashboard);

fullCalendarTriggerBtn.addEventListener('click', () => {
    currentFullCalendarDate = new Date(currentCalendarDate.getTime()); 
    switchToFullCalendar();
});


// -----------------------------------------------------------------------------------
// 5. الدوال المساعدة للواجهات والتصنيفات
// -----------------------------------------------------------------------------------

function getCategoryStyle(category) {
    switch (category) {
        case 'Design':
            return { color: 'text-red-300', bg: 'bg-red-900/40', border: 'border-red-400/50' };
        case 'Code':
            return { color: 'text-green-300', bg: 'bg-green-900/40', border: 'border-green-400/50' };
        case 'Meeting':
            return { color: 'text-yellow-300', bg: 'bg-yellow-900/40', border: 'border-yellow-400/50' };
        case 'General':
        default:
            return { color: 'text-gray-300', bg: 'bg-gray-700/40', border: 'border-gray-500/50' };
    }
}

// -----------------------------------------------------------------------------------
// 6. إدارة المهام والسحب والإفلات
// -----------------------------------------------------------------------------------

async function loadTasks() {
    allTasks = await getAllTasks();
    renderTasks();
    renderCalendar();
    renderStatistics();
}

function renderTasks() {
    taskList.innerHTML = '';
    const pendingTasks = allTasks.filter(task => !task.isCompleted);

    if (pendingTasks.length === 0) {
        taskList.innerHTML = '<p class="text-gray-500 text-center mt-10">...لا توجد مهام حتى الآن...</p>';
        return;
    }

    pendingTasks.forEach(task => {
        const { color, bg, border } = getCategoryStyle(task.category);
        
        const taskElement = document.createElement('div');
        taskElement.className = `glass-card-sm p-4 border-l-4 ${border} hover:shadow-neon-glow-hover transition duration-300 cursor-pointer flex justify-between items-center group relative`;
        taskElement.setAttribute('draggable', true);
        taskElement.dataset.taskId = task.id; 
        taskElement.addEventListener('dragstart', handleDragStart);

        const titleAndDate = document.createElement('div');
        titleAndDate.className = 'flex flex-col';
        
        const taskTitle = document.createElement('span');
        taskTitle.textContent = task.title;

        const taskDate = document.createElement('span');
        taskDate.className = 'text-xs text-gray-400 mt-1';
        if (task.dueDate) {
            taskDate.textContent = `الموعد: ${task.dueDate}`;
        }
        
        titleAndDate.appendChild(taskTitle);
        if (task.dueDate) titleAndDate.appendChild(taskDate);

        const taskInfo = document.createElement('div');
        taskInfo.className = 'flex items-center gap-3';
        
        const taskCategory = document.createElement('span');
        taskCategory.className = `text-sm ${bg} ${color} px-3 py-1 rounded-full border ${border}`;
        taskCategory.textContent = task.category;

        const completeBtn = document.createElement('button');
        completeBtn.className = 'text-green-400 hover:text-green-300 transition duration-150 p-1 rounded-full hover:bg-white/10';
        completeBtn.innerHTML = '<ion-icon name="checkmark-circle-outline" class="text-2xl"></ion-icon>';
        completeBtn.addEventListener('click', (e) => {
            e.stopPropagation(); 
            markTaskCompleted(task.id);
        });

        taskInfo.appendChild(taskCategory);
        taskInfo.appendChild(completeBtn);
        taskElement.appendChild(titleAndDate);
        taskElement.appendChild(taskInfo);
        taskList.appendChild(taskElement);
    });
}

async function markTaskCompleted(id) {
    await updateTaskCompletion(id, true);
    playSound(taskCompleteSound); // 📢 تشغيل صوت إكمال المهمة
    await loadTasks(); 
}

function handleDragStart(e) {
    e.dataTransfer.setData('taskId', e.target.dataset.taskId);
    e.dataTransfer.effectAllowed = 'move';
}

function handleDragOver(e) {
    e.preventDefault(); 
    e.dataTransfer.dropEffect = 'move';
    e.currentTarget.classList.add('ring-4', 'ring-neon-pink/50'); 
}

function handleDragLeave(e) {
    e.currentTarget.classList.remove('ring-4', 'ring-neon-pink/50');
}

async function handleDrop(e) {
    e.preventDefault();
    e.currentTarget.classList.remove('ring-4', 'ring-neon-pink/50');
    
    const taskId = e.dataTransfer.getData('taskId');
    const newDate = e.currentTarget.dataset.date;
    
    if (taskId && newDate) {
        await updateTaskDueDate(parseInt(taskId), newDate);
        await loadTasks(); 
        
        if (!fullCalendarView.classList.contains('hidden')) {
            renderFullCalendar();
        }
    }
}

taskForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const title = taskTitleInput.value.trim();
    const category = taskCategorySelect.value;
    const dueDate = taskDueDateInput.value; 

    if (title) {
        await addTaskToDB({ title, category, isCompleted: false, dueDate });
        taskTitleInput.value = '';
        taskDueDateInput.value = '';
        playSound(taskAddSound); // 📢 تشغيل صوت إضافة مهمة
        await loadTasks();
    }
});

// -----------------------------------------------------------------------------------
// 7. منطق التقويم المصغر (Dashboard)
// -----------------------------------------------------------------------------------

function renderCalendar() {
    calendarGrid.querySelectorAll('.day-cell').forEach(cell => cell.remove());

    const month = currentCalendarDate.getMonth();
    const year = currentCalendarDate.getFullYear();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const firstDayOfMonth = new Date(year, month, 1).getDay(); 
    const startDayIndex = (firstDayOfMonth + 1) % 7; 

    currentMonthDisplay.textContent = currentCalendarDate.toLocaleDateString('ar-EG', { month: 'long', year: 'numeric' });

    for (let i = 0; i < startDayIndex; i++) {
        const emptyCell = document.createElement('div');
        emptyCell.className = 'p-1';
        calendarGrid.appendChild(emptyCell);
    }

    for (let day = 1; day <= daysInMonth; day++) {
        const dayCell = document.createElement('div');
        const currentDateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
        
        dayCell.className = 'day-cell p-1 rounded-lg text-center cursor-pointer transition duration-200 relative';
        dayCell.dataset.date = currentDateStr;

        dayCell.addEventListener('dragover', handleDragOver);
        dayCell.addEventListener('drop', handleDrop);
        dayCell.addEventListener('dragleave', handleDragLeave);

        if (day === new Date().getDate() && month === new Date().getMonth() && year === new Date().getFullYear()) {
            dayCell.classList.add('bg-neon-blue/30', 'ring-2', 'ring-neon-blue', 'font-bold');
        } else {
            dayCell.classList.add('hover:bg-gray-700/50');
        }
        
        dayCell.innerHTML = `<span class="block">${day}</span>`;
        
        const scheduledTasks = allTasks.filter(t => t.dueDate === currentDateStr && !t.isCompleted);
        if (scheduledTasks.length > 0) {
            const indicator = document.createElement('span');
            indicator.className = 'absolute top-0.5 right-0.5 w-1.5 h-1.5 bg-neon-pink rounded-full shadow-lg shadow-neon-pink/70';
            dayCell.appendChild(indicator);
        }

        calendarGrid.appendChild(dayCell);
    }
}

prevMonthBtn.addEventListener('click', () => {
    currentCalendarDate.setMonth(currentCalendarDate.getMonth() - 1);
    renderCalendar();
});

nextMonthBtn.addEventListener('click', () => {
    currentCalendarDate.setMonth(currentCalendarDate.getMonth() + 1);
    renderCalendar();
});

// -----------------------------------------------------------------------------------
// 8. منطق التقويم الكامل (Full Calendar Logic)
// -----------------------------------------------------------------------------------

function renderFullCalendar() {
    fullCalendarGrid.innerHTML = ''; 
    const month = currentFullCalendarDate.getMonth();
    const year = currentFullCalendarDate.getFullYear();
    
    fullCalendarMonthDisplay.textContent = currentFullCalendarDate.toLocaleDateString('ar-EG', { 
        month: 'long', 
        year: 'numeric' 
    });

    if (currentView === 'month') {
        renderFullMonthView(month, year);
        fullCalendarGrid.classList.remove('grid-cols-8'); 
        fullCalendarGrid.classList.add('grid-cols-7');
    } 
    // ... يمكن إضافة منطق renderFullWeekView مستقبلاً
    else if (currentView === 'week') {
        fullCalendarGrid.innerHTML = '<div class="col-span-7 text-center text-neon-pink p-10">العرض الأسبوعي قيد التطوير...</div>';
    }
}

function renderFullMonthView(month, year) {
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const firstDayOfMonth = new Date(year, month, 1).getDay(); 
    const startDayIndex = (firstDayOfMonth + 1) % 7; 
    
    const dayNames = ['السبت', 'الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة'];

    dayNames.forEach(dayName => {
        const header = document.createElement('div');
        header.className = 'p-3 bg-gray-900 border-b border-gray-700/50 text-neon-pink font-bold text-center text-sm';
        header.textContent = dayName;
        fullCalendarGrid.appendChild(header);
    });
    
    for (let i = 0; i < startDayIndex; i++) {
        const emptyCell = document.createElement('div');
        emptyCell.className = 'p-4 bg-dark-bg/30 border-r border-gray-800/50';
        fullCalendarGrid.appendChild(emptyCell);
    }

    for (let day = 1; day <= daysInMonth; day++) {
        const dayCell = document.createElement('div');
        const currentDateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
        
        dayCell.className = 'calendar-full-day p-2 border-r border-b border-gray-800/50 hover:bg-neon-blue/10 transition duration-200 min-h-[100px] relative';
        dayCell.dataset.date = currentDateStr;

        const isToday = day === new Date().getDate() && month === new Date().getMonth() && year === new Date().getFullYear();
        dayCell.innerHTML = `<span class="text-lg font-bold ${isToday ? 'text-neon-pink' : 'text-white/80'}">${day}</span><div class="task-list-day space-y-1 mt-2"></div>`;
        
        dayCell.addEventListener('dragover', handleDragOver);
        dayCell.addEventListener('drop', handleDrop);
        dayCell.addEventListener('dragleave', handleDragLeave);
        
        fullCalendarGrid.appendChild(dayCell);
        
        const tasksForDay = allTasks.filter(t => t.dueDate === currentDateStr && !t.isCompleted);
        const taskListDay = dayCell.querySelector('.task-list-day');
        
        tasksForDay.forEach(task => {
            const { color, bg } = getCategoryStyle(task.category);
            const taskSpan = document.createElement('span');
            
            taskSpan.className = `flex justify-between items-center text-xs truncate ${color} ${bg} px-2 py-0.5 rounded-full cursor-pointer hover:shadow-neon-glow transition duration-200`;
            taskSpan.innerHTML = `<span class="truncate">${task.title}</span><ion-icon name="checkmark-circle-outline" class="text-base text-green-400 hover:text-green-300 ml-1"></ion-icon>`;
            
            taskSpan.setAttribute('draggable', true);
            taskSpan.dataset.taskId = task.id;
            
            taskSpan.querySelector('ion-icon').addEventListener('click', async (e) => {
                e.stopPropagation();
                await markTaskCompleted(task.id);
                renderFullCalendar();
            });

            taskSpan.addEventListener('dragstart', handleDragStart);
            taskListDay.appendChild(taskSpan);
        });
    }
}

calendarPrevBtn.addEventListener('click', () => {
    currentFullCalendarDate.setMonth(currentFullCalendarDate.getMonth() - 1);
    renderFullCalendar();
});

calendarNextBtn.addEventListener('click', () => {
    currentFullCalendarDate.setMonth(currentFullCalendarDate.getMonth() + 1);
    renderFullCalendar();
});

viewButtons.forEach(btn => {
    btn.addEventListener('click', (e) => {
        viewButtons.forEach(b => {
            b.classList.remove('bg-neon-pink', 'text-white');
            b.classList.add('text-gray-400');
        });
        e.currentTarget.classList.add('bg-neon-pink', 'text-white');
        e.currentTarget.classList.remove('text-gray-400');
        
        currentView = e.currentTarget.dataset.view;
        renderFullCalendar();
    });
});

// -----------------------------------------------------------------------------------
// 9. منطق Pomodoro وتخزين الحالة (Local Storage)
// -----------------------------------------------------------------------------------

function updateTimerDisplay() {
    const minutes = Math.floor(timeLeft / 60);
    const seconds = timeLeft % 60;
    pomodoroTimerDisplay.textContent = `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
    updateProgressRing();
    
    savePomodoroState({
        timeLeft,
        isRunning,
        currentSessionType,
        pomodoroDuration,
        lastUpdated: Date.now()
    });
}

function updateProgressRing() {
    const dashoffset = circumference - (timeLeft / pomodoroDuration) * circumference;
    pomodoroProgressRing.style.strokeDashoffset = dashoffset;
}

function startTimer() {
    if (isRunning) return;
    isRunning = true;
    startPauseBtn.innerHTML = '<ion-icon name="pause-outline"></ion-icon> إيقاف مؤقت';
    
    // 📢 تشغيل صوت بداية التركيز/الراحة
    if (currentSessionType === 'عمل') {
        playSound(startFocusSound);
    } else {
        playSound(startBreakSound);
    }

    timer = setInterval(() => {
        if (timeLeft > 0) {
            timeLeft--;
            updateTimerDisplay();
        } else {
            clearInterval(timer);
            isRunning = false;
            
            playSound(sessionEndSound); // 📢 تشغيل صوت انتهاء الجلسة

            const nextDuration = currentSessionType === 'عمل' ? 5 * 60 : 25 * 60;
            const nextType = currentSessionType === 'عمل' ? 'راحة قصيرة' : 'عمل';

            timerStatusDisplay.textContent = 'انتهت الجلسة!';
            alert(`انتهت جلسة ${currentSessionType}! سيتم بدء ${nextType}.`);
            
            // إعادة التعيين إلى الجلسة التالية
            resetTimer(nextDuration); 
            startTimer(); // بدء الجلسة التالية تلقائياً
        }
    }, 1000);
}

function pauseTimer() {
    clearInterval(timer);
    isRunning = false;
    startPauseBtn.innerHTML = '<ion-icon name="play-outline"></ion-icon> استئناف';
    updateTimerDisplay(); 
}

function resetTimer(duration = pomodoroDuration) {
    clearInterval(timer);
    isRunning = false;
    timeLeft = duration;
    pomodoroDuration = duration;
    currentSessionType = duration === 25 * 60 ? 'عمل' : (duration === 5 * 60 ? 'راحة قصيرة' : 'راحة طويلة');
    timerStatusDisplay.textContent = `جاهز للتركيز (${currentSessionType})`;
    startPauseBtn.innerHTML = '<ion-icon name="play-outline"></ion-icon> ابدأ';
    updateTimerDisplay();
    savePomodoroState({
        timeLeft,
        isRunning,
        currentSessionType,
        pomodoroDuration,
        lastUpdated: Date.now()
    });
    updateActiveSessionButton();
}

function updateActiveSessionButton() {
    sessionTypeBtns.forEach(b => {
        b.classList.remove('bg-neon-pink/30', 'border-neon-pink/50', 'text-neon-pink', 'font-semibold');
        b.classList.add('text-gray-400', 'hover:bg-gray-700/50');

        if (parseInt(b.dataset.time) * 60 === pomodoroDuration) {
            b.classList.add('bg-neon-pink/30', 'border-neon-pink/50', 'text-neon-pink', 'font-semibold');
            b.classList.remove('text-gray-400', 'hover:bg-gray-700/50');
        }
    });
}


startPauseBtn.addEventListener('click', () => {
    if (isRunning) {
        pauseTimer();
    } else {
        startTimer();
    }
});

resetBtn.addEventListener('click', () => {
    resetTimer(pomodoroDuration); 
});

sessionTypeBtns.forEach(btn => {
    btn.addEventListener('click', (e) => {
        const newDuration = parseInt(e.currentTarget.dataset.time) * 60;
        resetTimer(newDuration);
    });
});


// -----------------------------------------------------------------------------------
// 10. منطق الإحصائيات (Statistics Logic)
// -----------------------------------------------------------------------------------

function renderStatistics() {
    // (لم يتغير)
    const today = new Date().toISOString().split('T')[0];
    const dayStart = new Date(today);
    
    const dailyTasks = allTasks.filter(t => t.dueDate === today);
    const dailyCompleted = dailyTasks.filter(t => t.isCompleted).length;
    const dailyTotal = dailyTasks.length;

    let dailyCompletionPercentage = 0;
    if (dailyTotal > 0) {
        dailyCompletionPercentage = Math.round((dailyCompleted / dailyTotal) * 100);
    }
    
    const circumferenceDaily = 282.7; // 2 * PI * 45
    const dailyOffset = circumferenceDaily - (dailyCompletionPercentage / 100) * circumferenceDaily;
    dailyCompletionRing.style.strokeDashoffset = dailyOffset;
    dailyCompletionValue.textContent = `${dailyCompletionPercentage}%`;

    const weekAgo = new Date(dayStart);
    weekAgo.setDate(dayStart.getDate() - dayStart.getDay() + 1); 
    const weekAgoStr = weekAgo.toISOString().split('T')[0];

    const weeklyTasks = allTasks.filter(t => t.dueDate >= weekAgoStr);

    const weeklyCompleted = weeklyTasks.filter(t => t.isCompleted).length;
    const weeklyTotal = weeklyTasks.length;

    let weeklyCompletionPercentage = 0;
    if (weeklyTotal > 0) {
        weeklyCompletionPercentage = Math.round((weeklyCompleted / weeklyTotal) * 100);
    }

    weeklyCompletionBar.style.width = `${weeklyCompletionPercentage}%`;
    weeklyTasksCompletedSpan.textContent = weeklyCompleted;
    weeklyTasksTotalSpan.textContent = weeklyTotal;
}


// -----------------------------------------------------------------------------------
// 11. التهيئة (Initialization)
// -----------------------------------------------------------------------------------

function restorePomodoroState() {
    const state = getPomodoroState();
    
    if (state && state.timeLeft > 0) {
        const timeElapsedSinceSave = Math.floor((Date.now() - state.lastUpdated) / 1000);
        
        timeLeft = state.timeLeft - timeElapsedSinceSave;
        pomodoroDuration = state.pomodoroDuration;
        currentSessionType = state.currentSessionType;

        if (timeLeft <= 0) {
            resetTimer(pomodoroDuration);
        } else {
            timerStatusDisplay.textContent = `مستأنف (${currentSessionType})`;
            updateTimerDisplay(); 
            updateActiveSessionButton();
            
            if (state.isRunning) {
                startTimer();
            } else {
                startPauseBtn.innerHTML = '<ion-icon name="play-outline"></ion-icon> استئناف';
            }
        }
    } else {
        resetTimer(25 * 60);
    }
}

async function initApp() {
    await initDB();
    await loadTasks();
    restorePomodoroState(); 
}

initApp();