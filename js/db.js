/**
 * js/db.js
 * إعداد وظائف IndexedDB للتعامل مع تخزين المهام محليًا، وإضافة Local Storage لحفظ حالة Pomodoro.
 * 🚨 تم تصحيح خطأ 'Duplicate export'.
 */

// ----------------------------------------------------------------------
// 1. إعداد IndexedDB (قاعدة بيانات المهام)
// ----------------------------------------------------------------------

const DB_NAME = 'FutureOrganizerDB';
const DB_VERSION = 1;
const OBJECT_STORE_NAME = 'tasks';

let db;

/**
 * 🛠️ وظيفة فتح وإنشاء قاعدة البيانات (initDB)
 */
function initDB() {
    return new Promise((resolve, reject) => {
        const request = indexedDB.open(DB_NAME, DB_VERSION);

        request.onupgradeneeded = function(e) {
            db = e.target.result;
            
            if (!db.objectStoreNames.contains(OBJECT_STORE_NAME)) {
                const objectStore = db.createObjectStore(OBJECT_STORE_NAME, { 
                    keyPath: 'id', 
                    autoIncrement: true 
                });
                
                // إنشاء فهارس
                objectStore.createIndex('isCompleted', 'isCompleted', { unique: false }); 
                objectStore.createIndex('dueDate', 'dueDate', { unique: false }); 
                
                console.log(`IndexedDB: تم إنشاء متجر الكائنات ${OBJECT_STORE_NAME} بنجاح.`);
            }
        };

        request.onsuccess = function(e) {
            db = e.target.result;
            console.log("IndexedDB: تم الاتصال بنجاح.");
            resolve(db);
        };

        request.onerror = function(e) {
            console.error("IndexedDB Error:", e.target.error);
            reject(e.target.error);
        };
    });
}

/**
 * 🔑 وظيفة للحصول على معاملة (Transaction)
 */
function getTransaction(mode) {
    if (!db) {
        throw new Error("قاعدة البيانات غير مفتوحة."); 
    }
    const transaction = db.transaction([OBJECT_STORE_NAME], mode);
    const store = transaction.objectStore(OBJECT_STORE_NAME);
    return { store, transaction };
}

// ----------------------------------------------------------------------
// 2. دوال CRUD الأساسية (للمهام)
// ----------------------------------------------------------------------

async function addTaskToDB(task) { 
    const { store } = getTransaction('readwrite');
    return new Promise((resolve, reject) => {
        const request = store.add(task); 
        request.onsuccess = () => resolve(request.result); 
        request.onerror = () => reject(request.error);
    });
}

async function getAllTasks() {
    const { store } = getTransaction('readonly');
    return new Promise((resolve, reject) => {
        const request = store.getAll();
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
    });
}

async function updateTaskCompletion(taskId, isCompleted) {
    const { store } = getTransaction('readwrite');
    return new Promise((resolve, reject) => {
        const getRequest = store.get(taskId);
        
        getRequest.onsuccess = function() {
            const task = getRequest.result;
            if (task) {
                task.isCompleted = isCompleted;
                const putRequest = store.put(task);
                putRequest.onsuccess = () => resolve();
                putRequest.onerror = () => reject(putRequest.error);
            } else {
                reject(new Error("المهمة غير موجودة"));
            }
        };
        getRequest.onerror = () => reject(getRequest.error);
    });
}

async function updateTaskDueDate(taskId, newDate) {
    const { store } = getTransaction('readwrite');
    return new Promise((resolve, reject) => {
        const getRequest = store.get(taskId);
        
        getRequest.onsuccess = function() {
            const task = getRequest.result;
            if (task) {
                task.dueDate = newDate;
                const putRequest = store.put(task);
                putRequest.onsuccess = () => resolve();
                putRequest.onerror = () => reject(putRequest.error);
            } else {
                reject(new Error("المهمة غير موجودة"));
            }
        };
        getRequest.onerror = () => reject(getRequest.error);
    });
}

async function deleteTaskFromDB(id) { 
    const { store } = getTransaction('readwrite');
    return new Promise((resolve, reject) => {
        const request = store.delete(id);
        request.onsuccess = () => resolve();
        request.onerror = () => reject(request.error);
    });
}


// ----------------------------------------------------------------------
// 3. دوال إدارة حالة Pomodoro (Local Storage) - (تم تصحيح التصدير)
// ----------------------------------------------------------------------

const POMODORO_STORAGE_KEY = 'pomodoroState';

/**
 * 💾 حفظ حالة المؤقت الحالية في Local Storage
 * 🚨 تم إزالة كلمة 'export'
 */
function savePomodoroState(state) {
    try {
        localStorage.setItem(POMODORO_STORAGE_KEY, JSON.stringify(state));
    } catch (e) {
        console.error("Local Storage: فشل حفظ الحالة.", e);
    }
}

/**
 * 📖 جلب حالة المؤقت من Local Storage
 * 🚨 تم إزالة كلمة 'export'
 */
function getPomodoroState() {
    try {
        const state = localStorage.getItem(POMODORO_STORAGE_KEY);
        return state ? JSON.parse(state) : null;
    } catch (e) {
        console.error("Local Storage: فشل جلب الحالة.", e);
        return null;
    }
}


// ----------------------------------------------------------------------
// 4. التهيئة والتصدير (قائمة التصدير النهائية)
// ----------------------------------------------------------------------

// تشغيل التهيئة عند تحميل السكربت 
initDB().catch(err => {
    console.error("فشل في تهيئة قاعدة البيانات المحلية:", err);
});

// تصدير جميع الدوال لاستخدامها في ملف app.js
export { 
    initDB, 
    addTaskToDB, 
    getAllTasks, 
    updateTaskCompletion, 
    deleteTaskFromDB,
    updateTaskDueDate,
    // تصدير وظائف Local Storage (من هنا فقط):
    savePomodoroState,
    getPomodoroState 
};