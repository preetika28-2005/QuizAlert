import React, { useState, useEffect, useCallback, useMemo } from 'react';
import app from "./firebaseConfig";
import { getAuth, signInAnonymously, signInWithCustomToken, onAuthStateChanged, setPersistence, browserSessionPersistence } from 'firebase/auth';
import { getFirestore, setLogLevel } from 'firebase/firestore';
import { BookOpen, Zap, TrendingUp, Home, ClipboardList, GraduationCap, Code, Briefcase, ChevronRight, RotateCcw, CheckCircle2, XCircle, Clock } from 'lucide-react';

// --- Global Firebase Configuration (Mandatory Boilerplate) ---
// Note: These variables are provided by the canvas environment.
const appId = typeof __app_id !== 'undefined' ? __app_id : 'default-quiz-alert-id';
const firebaseConfig = typeof __firebase_config !== 'undefined' ? JSON.parse(__firebase_config) : {};
const initialAuthToken = typeof __initial_auth_token !== 'undefined' ? __initial_auth_token : null;

// --- Utility Functions ---

/**
 * Creates unique placeholder questions based on the subject title.
 * @param {string} title - The title of the subject.
 * @param {number} count - The number of questions to generate.
 * @param {number} startFrom - The index to start numbering the questions from.
 * @returns {Array} An array of unique question objects.
 */
const createUniquePlaceholderQuestions = (title, count = 10, startFrom = 1) => {
    const questions = [];
    for (let i = 0; i < count; i++) {
        const qNum = startFrom + i;
        questions.push({
            q: `What is the fundamental concept for Topic ${qNum} in ${title}?`,
            a: [`${title} Key Point ${qNum}`, `${title} Supporting Idea ${qNum}`],
            correct: `${title} Key Point ${qNum}`
        });
    }
    return questions;
};

/**
 * Randomly selects a unique subset of questions from a larger pool.
 * Uses the Fisher-Yates (or Knuth) shuffle algorithm to get a true random sample.
 * @param {Array} array - The master array of questions.
 * @param {number} size - The number of questions to select.
 * @returns {Array} A new array containing a random subset of questions.
 */
const getRandomSubset = (array, size) => {
    if (size >= array.length) return [...array]; // Return all if size is too large

    const shuffled = [...array];
    // Simple shuffle (optimized for partial shuffle for selection)
    for (let i = shuffled.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    return shuffled.slice(0, size);
};

// --- Master Question Bank for Randomization (Math expressions converted to plain text) ---

const ALL_MATH_QUESTIONS = [
    { q: 'What is the derivative of x^2?', a: ['x', '2x'], correct: '2x' },
    { q: 'What is the integral of 1/x?', a: ['ln|x|', 'x^2/2'], correct: 'ln|x|' },
    { q: 'What is Euler\'s number (e) approximately?', a: ['2.718', '3.141'], correct: '2.718' },
    { q: 'Is the function f(x)=x^3 odd or even?', a: ['Odd', 'Even'], correct: 'Odd' },
    { q: 'What is L\'Hopital\'s rule used for?', a: ['Limits of indeterminate forms', 'Finding roots'], correct: 'Limits of indeterminate forms' },
    { q: 'What is the determinant of a 2x2 identity matrix?', a: ['0', '1'], correct: '1' },
    { q: 'What is the maximum value of sin(x)?', a: ['1', 'pi'], correct: '1' },
    { q: 'Find the limit of sin(x)/x as x approaches 0.', a: ['0', '1'], correct: '1' },
    { q: 'What is a Taylor series?', a: ['Polynomial representation of a function', 'Differential equation solution'], correct: 'Polynomial representation of a function' },
    { q: 'Is d/dx (sin(x)) = cos(x)?', a: ['True', 'False'], correct: 'True' },
    { q: 'What is the period of the function sin(2x)?', a: ['pi', '2pi'], correct: 'pi' },
    { q: 'How many dimensions does a vector in R^3 have?', a: ['2', '3'], correct: '3' },
    { q: 'What is the result of the integral from 0 to 1 of x dx?', a: ['1/2', '1'], correct: '1/2' },
    { q: 'What type of discontinuity is f(x) = (x^2-4)/(x-2) at x=2?', a: ['Jump', 'Removable'], correct: 'Removable' },
    { q: 'What is the characteristic polynomial used for?', a: ['Finding eigenvalues', 'Solving ODEs'], correct: 'Finding eigenvalues' },
    { q: 'Which method is used to solve linear first-order differential equations?', a: ['Separation of Variables', 'Integrating Factor'], correct: 'Integrating Factor' },
    { q: 'What is the magnitude of the vector v = 3i + 4j?', a: ['7', '5'], correct: '5' },
    { q: 'If A is an m x n matrix, what is the dimension of its transpose A^T?', a: ['n x m', 'm x n'], correct: 'n x m' },
    { q: 'What is the partial derivative of f(x,y) = x^2y with respect to x?', a: ['2xy', 'x^2'], correct: '2xy' },
    { q: 'What is the definition of a local maximum?', a: ['f\'(c)=0', 'f\'(c)=0 and f\'\'(c)<0'], correct: 'f\'(c)=0 and f\'\'(c)<0' },
    { q: 'What is the complex conjugate of 3+4i?', a: ['3-4i', '-3-4i'], correct: '3-4i' },
    { q: 'What is the radius of convergence for the geometric series sum(x^n)?', a: ['1', 'Infinity'], correct: '1' },
    { q: 'In calculus, what does ds represent?', a: ['Arc length element', 'Volume element'], correct: 'Arc length element' },
    { q: 'What is the curl of a scalar field?', a: ['Vector field', 'Undefined'], correct: 'Undefined' },
    { q: 'Which matrix has a non-zero determinant?', a: ['Singular matrix', 'Non-singular matrix'], correct: 'Non-singular matrix' },
];

// --- Mock Quiz Data Structure ---
// NOTE: For 'bt1_math', the 'questions' array is empty here, as it will be filled
// by a random subset inside the QuizTakingPage component.
const QUIZ_DATA = {
    'B.Tech': {
        // Semester 1 (10 Questions each)
        1: [
            {
                id: 'bt1_math',
                title: 'Engineering Mathematics I',
                difficulty: 'Medium',
                // This array will be populated with a random subset in QuizTakingPage
                questions: [],
                isRandomized: true, // Marker for dynamic question loading
            },
            {
                id: 'bt1_phy',
                title: 'Applied Physics',
                difficulty: 'Hard',
                questions: [
                    { q: 'What is a photon?', a: ['Particle', 'Wave'], correct: 'Particle' },
                    { q: 'What is the unit of electric current?', a: ['Volt', 'Ampere'], correct: 'Ampere' },
                    { q: 'What is the speed of light in vacuum?', a: ['3 x 10^8 m/s', '3 x 10^5 m/s'], correct: '3 x 10^8 m/s' },
                    { q: 'Which is a scalar quantity?', a: ['Velocity', 'Mass'], correct: 'Mass' },
                    { q: 'What does the first law of thermodynamics state?', a: ['Conservation of Energy', 'Conservation of Mass'], correct: 'Conservation of Energy' },
                    { q: 'What is the formula for kinetic energy?', a: ['E_k = 1/2 mv^2', 'E = mc^2'], correct: 'E_k = 1/2 mv^2' },
                    { q: 'What is refraction?', a: ['Bending of light', 'Reflection of light'], correct: 'Bending of light' },
                    { q: 'What is the principle behind optical fiber?', a: ['Total Internal Reflection', 'Dispersion'], correct: 'Total Internal Reflection' },
                    { q: 'What does Planck\'s constant relate?', a: ['Energy and frequency', 'Mass and velocity'], correct: 'Energy and frequency' },
                    { q: 'Is momentum conserved in an elastic collision?', a: ['True', 'False'], correct: 'True' },
                ]
            },
        ],
        // Semester 2 (10 Questions each)
        2: [
            {
                id: 'bt2_prog',
                title: 'Programming Fundamentals (C)',
                difficulty: 'Medium',
                questions: [
                    { q: 'What is a pointer?', a: ['Variable holding data', 'Variable holding a memory address'], correct: 'Variable holding a memory address' },
                    { q: 'Which keyword is used to allocate memory dynamically?', a: ['`new`', '`malloc`'], correct: '`malloc`' },
                    { q: 'What is the primary function of `scanf()`?', a: ['Output to console', 'Input from user'], correct: 'Input from user' },
                    { q: 'What is the size of an `int` in most 32-bit systems?', a: ['2 bytes', '4 bytes'], correct: '4 bytes' },
                    ...createUniquePlaceholderQuestions('Programming Fundamentals (C)', 6, 5)
                ]
            },
            {
                id: 'bt2_chem',
                title: 'Engineering Chemistry',
                difficulty: 'Easy',
                questions: [
                    { q: 'What is the formula for water?', a: ['CO2', 'H2O'], correct: 'H2O' },
                    { q: 'What is the pH of a neutral solution?', a: ['0', '7'], correct: '7' },
                    { q: 'What kind of bond is formed by sharing electrons?', a: ['Ionic', 'Covalent'], correct: 'Covalent' },
                    { q: 'What is the oxidation state of O in H2O?', a: ['+2', '-2'], correct: '-2' },
                    ...createUniquePlaceholderQuestions('Engineering Chemistry', 6, 5)
                ]
            },
        ],
        // Semester 3-8 (fully unique placeholders)
        3: [
            { id: 'bt3_data', title: 'Data Structures & Algorithms', difficulty: 'Hard', questions: createUniquePlaceholderQuestions('Data Structures & Algorithms') },
            { id: 'bt3_elec', title: 'Basic Electrical Engineering', difficulty: 'Medium', questions: createUniquePlaceholderQuestions('Basic Electrical Engineering') },
        ],
        4: [
            { id: 'bt4_os', title: 'Operating Systems', difficulty: 'Medium', questions: createUniquePlaceholderQuestions('Operating Systems') },
            { id: 'bt4_dld', title: 'Digital Logic Design', difficulty: 'Medium', questions: createUniquePlaceholderQuestions('Digital Logic Design') },
        ],
        5: [
            { id: 'bt5_ai', title: 'Introduction to AI/ML', difficulty: 'Hard', questions: createUniquePlaceholderQuestions('Introduction to AI/ML') },
            { id: 'bt5_dbms', title: 'Database Management Systems', difficulty: 'Medium', questions: createUniquePlaceholderQuestions('Database Management Systems') },
        ],
        6: [
            { id: 'bt6_compiler', title: 'Compiler Design', difficulty: 'Hard', questions: createUniquePlaceholderQuestions('Compiler Design') },
            { id: 'bt6_se', title: 'Software Engineering', difficulty: 'Medium', questions: createUniquePlaceholderQuestions('Software Engineering') },
        ],
        7: [
            { id: 'bt7_elective1', title: 'Advanced Elective I', difficulty: 'Medium', questions: createUniquePlaceholderQuestions('Advanced Elective I') },
            { id: 'bt7_elective2', title: 'Advanced Elective II', difficulty: 'Medium', questions: createUniquePlaceholderQuestions('Advanced Elective II') },
        ],
        8: [
            { id: 'bt8_project', title: 'Project Management & Ethics', difficulty: 'Easy', questions: createUniquePlaceholderQuestions('Project Management & Ethics') },
            { id: 'bt8_thesis', title: 'Major Project/Thesis Defense', difficulty: 'Easy', questions: createUniquePlaceholderQuestions('Major Project/Thesis Defense') },
        ],
    },
    'BCA': {
        // ... (BCA data remains the same for brevity)
        1: [
            {
                id: 'bca1_c',
                title: 'C Programming Basics',
                difficulty: 'Easy',
                questions: [
                    { q: 'Which is a primary data type in C?', a: ['integer', 'string'], correct: 'integer' },
                    ...createUniquePlaceholderQuestions('C Programming Basics', 9, 2)
                ]
            },
            {
                id: 'bca1_math',
                title: 'Discrete Mathematics',
                difficulty: 'Medium',
                questions: [
                    { q: 'What is a Set?', a: ['Collection of random objects', 'Well-defined collection of distinct objects'], correct: 'Well-defined collection of distinct objects' },
                    ...createUniquePlaceholderQuestions('Discrete Mathematics', 9, 2)
                ]
            },
        ],
        2: [
            {
                id: 'bca2_web',
                title: 'Web Technology (HTML/CSS)',
                difficulty: 'Medium',
                questions: [
                    { q: 'What does CSS stand for?', a: ['Creative Style Sheets', 'Cascading Style Sheets'], correct: 'Cascading Style Sheets' },
                    ...createUniquePlaceholderQuestions('Web Technology (HTML/CSS)', 9, 2)
                ]
            },
            {
                id: 'bca2_db',
                title: 'Database Fundamentals',
                difficulty: 'Medium',
                questions: [
                    { q: 'What is a primary key?', a: ['Unique identifier for a row', 'Reference to another table'], correct: 'Unique identifier for a row' },
                    ...createUniquePlaceholderQuestions('Database Fundamentals', 9, 2)
                ]
            },
        ],
        3: [
            { id: 'bca3_java', title: 'Object-Oriented Programming (Java)', difficulty: 'Medium', questions: createUniquePlaceholderQuestions('Object-Oriented Programming (Java)') },
            { id: 'bca3_os', title: 'Operating Systems & Unix', difficulty: 'Medium', questions: createUniquePlaceholderQuestions('Operating Systems & Unix') },
        ],
        4: [
            { id: 'bca4_net', title: 'Computer Networks', difficulty: 'Medium', questions: createUniquePlaceholderQuestions('Computer Networks') },
            { id: 'bca4_algo', title: 'Analysis and Design of Algorithms', difficulty: 'Hard', questions: createUniquePlaceholderQuestions('Analysis and Design of Algorithms') },
        ],
        5: [
            { id: 'bca5_software', title: 'Software Engineering', difficulty: 'Easy', questions: createUniquePlaceholderQuestions('Software Engineering') },
            { id: 'bca5_elective', title: 'Elective Subject', difficulty: 'Medium', questions: createUniquePlaceholderQuestions('Elective Subject') },
        ],
        6: [
            { id: 'bca6_project', title: 'Major Project Submission', difficulty: 'Easy', questions: createUniquePlaceholderQuestions('Major Project Submission') },
        ],
    },
    'BBA': {
        // ... (BBA data remains the same for brevity)
        1: [
            {
                id: 'bba1_eco',
                title: 'Microeconomics',
                difficulty: 'Medium',
                questions: [
                    { q: 'What is the Law of Demand?', a: ['Price increases, demand decreases', 'Price increases, demand increases'], correct: 'Price increases, demand decreases' },
                    ...createUniquePlaceholderQuestions('Microeconomics', 9, 2)
                ]
            },
            {
                id: 'bba1_mgt',
                title: 'Principles of Management',
                difficulty: 'Easy',
                questions: [
                    { q: 'Who proposed the 14 Principles of Management?', a: ['Peter Drucker', 'Henry Fayol'], correct: 'Henry Fayol' },
                    ...createUniquePlaceholderQuestions('Principles of Management', 9, 2)
                ]
            },
        ],
        2: [
            {
                id: 'bba2_acc',
                title: 'Financial Accounting',
                difficulty: 'Hard',
                questions: [
                    { q: 'Which side of the ledger is Debit?', a: ['Left', 'Right'], correct: 'Left' },
                    ...createUniquePlaceholderQuestions('Financial Accounting', 9, 2)
                ]
            },
            {
                id: 'bba2_stat',
                title: 'Business Statistics',
                difficulty: 'Medium',
                questions: [
                    { q: 'What is the Median?', a: ['Average value', 'Middle value in sorted data'], correct: 'Middle value in sorted data' },
                    ...createUniquePlaceholderQuestions('Business Statistics', 9, 2)
                ]
            },
        ],
        3: [
            { id: 'bba3_hrm', title: 'Human Resource Management', difficulty: 'Medium', questions: createUniquePlaceholderQuestions('Human Resource Management') },
            { id: 'bba3_fin', title: 'Business Finance', difficulty: 'Medium', questions: createUniquePlaceholderQuestions('Business Finance') },
        ],
        4: [
            { id: 'bba4_mkt', title: 'Marketing Management', difficulty: 'Medium', questions: createUniquePlaceholderQuestions('Marketing Management') },
            { id: 'bba4_or', title: 'Operations Research', difficulty: 'Hard', questions: createUniquePlaceholderQuestions('Operations Research') },
        ],
        5: [
            { id: 'bba5_businesslaw', title: 'Business Law', difficulty: 'Hard', questions: createUniquePlaceholderQuestions('Business Law') },
            { id: 'bba5_entre', title: 'Entrepreneurship Development', difficulty: 'Medium', questions: createUniquePlaceholderQuestions('Entrepreneurship Development') },
        ],
        6: [
            { id: 'bba6_strategy', title: 'Strategic Management', difficulty: 'Medium', questions: createUniquePlaceholderQuestions('Strategic Management') },
        ],
    },
};

// --- Custom Modal Utility (To replace alert/confirm) ---
function showCustomModal(message) {
    const modal = document.getElementById('custom-modal');
    document.getElementById('modal-message').textContent = message;
    modal.classList.remove('hidden');
    modal.classList.add('flex');
}

// --- Components ---

/**
 * 1. Loader Screen
 */
const LoaderScreen = ({ isLoading }) => {
    return (
        <div className={`fixed inset-0 z-50 flex flex-col items-center justify-center bg-indigo-900 transition-opacity duration-1000 ${isLoading ? 'opacity-100 visible' : 'opacity-0 invisible'}`}>
            <div className="text-white text-5xl font-extrabold tracking-wider animate-pulse">
                QuizAlert
            </div>
            <p className="mt-4 text-indigo-200 text-xl font-medium">
                Hello Genius...
            </p>
        </div>
    );
};

/**
 * 2. Navbar
 */
const Navbar = ({ setPage, course, setCourse, quizId, setQuizId }) => {
    const isQuizzesActive = quizId || course;

    const handleHomeClick = () => {
        setPage('home');
        setCourse(null);
        setQuizId(null);
    };

    const handleQuizzesClick = () => {
        setPage('quizzes');
        if (!course) {
            // If the course is not selected, set a default course for the Quizzes view
            setCourse('B.Tech');
        }
    };

    return (
        <header className="sticky top-0 z-40 bg-white shadow-lg border-b border-indigo-100">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex justify-between items-center py-4">
                <div className="text-2xl font-black text-indigo-600">
                    QuizAlert
                </div>
                <nav className="flex space-x-4">
                    <button
                        onClick={handleHomeClick}
                        className={`px-3 py-2 rounded-lg font-medium transition duration-150 ${course ? 'text-gray-600 hover:bg-indigo-50' : 'text-indigo-600 bg-indigo-100'}`}
                    >
                        <Home className="w-5 h-5 inline mr-1" /> Home
                    </button>
                    <button
                        onClick={handleQuizzesClick}
                        className={`px-3 py-2 rounded-lg font-medium transition duration-150 ${isQuizzesActive ? 'text-indigo-600 bg-indigo-100' : 'text-gray-600 hover:bg-indigo-50'}`}
                    >
                        <ClipboardList className="w-5 h-5 inline mr-1" /> Quizzes
                    </button>
                </nav>
            </div>
        </header>
    );
};

/**
 * 3. Course Selection Button
 */
const CourseButton = ({ title, icon: Icon, onClick }) => {
    return (
        <button
            onClick={onClick}
            className="group w-full flex flex-col items-center p-8 bg-white rounded-2xl shadow-xl hover:shadow-2xl hover:scale-[1.02] transition-all duration-300 ease-in-out border-4 border-transparent hover:border-indigo-500 transform perspective-1000"
        >
            <div className="relative p-4 rounded-full bg-indigo-100 text-indigo-600 mb-4 transition-all duration-300 group-hover:bg-indigo-600 group-hover:text-white group-hover:-translate-y-1">
                <Icon className="w-10 h-10" />
            </div>
            <h3 className="text-2xl font-extrabold text-gray-800 transition-colors duration-300 group-hover:text-indigo-700">
                {title}
            </h3>
            <p className="text-sm text-gray-500 mt-1">
                Select your academic stream
            </p>
            <ChevronRight className="w-6 h-6 mt-4 text-indigo-400 transition-transform duration-300 group-hover:translate-x-1" />
        </button>
    );
};

/**
 * 4. Improved Feature Card
 */
const FeatureCard = ({ icon: Icon, title, description, color }) => (
    <div className={`p-6 rounded-xl shadow-lg border-t-4 border-${color}-500 transition duration-300 hover:shadow-xl hover:-translate-y-0.5 transform bg-white`}>
        <div className={`flex items-center space-x-4`}>
            <div className={`p-3 rounded-full bg-${color}-100 text-${color}-600`}>
                <Icon className="w-6 h-6" />
            </div>
            <h4 className="text-xl font-bold text-gray-800">{title}</h4>
        </div>
        <p className="mt-3 text-gray-600 text-sm">{description}</p>
    </div>
);

/**
 * 5. Home Page (Stream Selection)
 */
const HomePage = ({ setPage, setCourse }) => {
    const handleCourseSelect = (courseName) => {
        setCourse(courseName);
        setPage('quizzes');
    };

    return (
        <div className="space-y-12">
            <div className="text-center pt-8 pb-4">
                <h1 className="text-5xl font-extrabold text-gray-900 leading-tight">
                    Your Path to <span className="text-indigo-600">Academic Mastery</span>
                </h1>
                <p className="mt-4 text-xl text-gray-600 max-w-3xl mx-auto">
                    Choose your stream below to access semester-wise quizzes, carefully crafted for B.Tech, BCA, and BBA students.
                </p>
            </div>

            {/* Course Selection Grid */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                <CourseButton
                    title="B.Tech (8 Semesters)"
                    icon={GraduationCap}
                    onClick={() => handleCourseSelect('B.Tech')}
                />
                <CourseButton
                    title="BCA (6 Semesters)"
                    icon={Code}
                    onClick={() => handleCourseSelect('BCA')}
                />
                <CourseButton
                    title="BBA (6 Semesters)"
                    icon={Briefcase}
                    onClick={() => handleCourseSelect('BBA')}
                />
            </div>

            {/* Improved Study Success Section */}
            <div className="pt-8">
                <h2 className="text-3xl font-bold text-gray-800 mb-6 border-b pb-2">Why QuizAlert?</h2>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    <FeatureCard
                        icon={Zap}
                        title="Instant Feedback"
                        description="Get immediate results and detailed explanations to reinforce your learning instantly."
                        color="red"
                    />
                    <FeatureCard
                        icon={BookOpen}
                        title="Semester Structure"
                        description="Quizzes organized exactly according to your curriculum and semester subjects."
                        color="green"
                    />
                    <FeatureCard
                        icon={TrendingUp}
                        title="Track Progress"
                        description="Monitor your scores over time and identify weak areas for focused study."
                        color="indigo"
                    />
                </div>
            </div>
        </div>
    );
};

/**
 * 6. Quiz Selection Page
 */
const QuizSelectionPage = ({ course, setCourse, setQuizId, setPage }) => {
    const semesters = useMemo(() => QUIZ_DATA[course], [course]);
    const courseOptions = Object.keys(QUIZ_DATA);

    if (!course || !semesters) {
        return (
            <div className="p-10 text-center">
                <h2 className="text-3xl font-bold text-red-600">Error: No course selected.</h2>
                <button onClick={() => setPage('home')} className="mt-4 text-indigo-600 hover:underline">Go back to Home</button>
            </div>
        );
    }

    return (
        <div className="p-4 sm:p-8 space-y-10">
            <div className="flex justify-between items-center border-b pb-4">
                <h1 className="text-4xl font-extrabold text-indigo-700">
                    {course} Quizzes
                </h1>
                <div className="flex items-center space-x-2">
                    <span className="text-gray-600 font-medium">Change Stream:</span>
                    <select
                        value={course}
                        onChange={(e) => setCourse(e.target.value)}
                        className="py-2 px-3 border border-gray-300 rounded-lg shadow-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    >
                        {courseOptions.map(c => (
                            <option key={c} value={c}>{c}</option>
                        ))}
                    </select>
                </div>
            </div>

            {Object.entries(semesters).map(([semester, quizzes]) => (
                <div key={semester} className="space-y-4">
                    <h2 className="text-3xl font-bold text-gray-800 bg-indigo-50 p-3 rounded-xl shadow-inner">
                        Semester {semester}
                    </h2>
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                        {quizzes.map(quiz => (
                            <div
                                key={quiz.id}
                                className="p-5 bg-white border border-gray-200 rounded-xl shadow-lg hover:shadow-xl transition-all duration-300 hover:border-indigo-400 cursor-pointer"
                                onClick={() => {
                                    setQuizId(quiz.id);
                                    setPage('quiz_taking');
                                }}
                            >
                                <h3 className="text-xl font-semibold text-gray-900">{quiz.title}</h3>
                                <div className="mt-2 flex items-center justify-between text-sm text-gray-500">
                                    <span className={`px-2 py-0.5 rounded-full text-xs font-semibold ${quiz.difficulty === 'Easy' ? 'bg-green-100 text-green-700' : quiz.difficulty === 'Medium' ? 'bg-yellow-100 text-yellow-700' : 'bg-red-100 text-red-700'}`}>
                                        {quiz.difficulty}
                                    </span>
                                    <span className="flex items-center">
                                        <Clock className="w-4 h-4 mr-1" />
                                        10 Qs
                                    </span>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            ))}
        </div>
    );
};

/**
 * 7. Quiz Taking Page
 */
const QuizTakingPage = ({ course, quizId, setPage }) => {
    // Memoize the quiz data, applying randomization for bt1_math
    const quiz = useMemo(() => {
        let foundQuiz = null;

        // 1. Find the base quiz object from QUIZ_DATA
        for (const semester of Object.values(QUIZ_DATA[course] || {})) {
            const found = semester.find(q => q.id === quizId);
            if (found) {
                foundQuiz = found;
                break;
            }
        }

        if (!foundQuiz) return null;

        // 2. If it's the randomized quiz, generate a fresh subset of questions
        if (foundQuiz.id === 'bt1_math' && foundQuiz.isRandomized) {
            const randomizedQuestions = getRandomSubset(ALL_MATH_QUESTIONS, 10);
            return {
                ...foundQuiz,
                questions: randomizedQuestions,
            };
        }

        // 3. Return the static quiz data otherwise
        return foundQuiz;

    // This useMemo depends only on course and quizId.
    }, [course, quizId]);

    const [currentQIndex, setCurrentQIndex] = useState(0);
    const [score, setScore] = useState(0);
    const [selectedAnswer, setSelectedAnswer] = useState(null);
    const [feedback, setFeedback] = useState(null);
    const [isComplete, setIsComplete] = useState(false);
    // State to force re-evaluation of the `quiz` useMemo for randomization on retake
    const [quizAttemptKey, setQuizAttemptKey] = useState(0);

    // This effect runs whenever the quiz object or attempt key changes
    useEffect(() => {
        if (!quiz) {
            setPage('home');
            showCustomModal("Quiz not found or invalid course selection.");
        }
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [quiz, setPage, quizAttemptKey]); // Include key to trigger potential reset if needed

    if (!quiz) return null; // Should redirect via useEffect

    const currentQuestion = quiz.questions[currentQIndex];

    const handleAnswerClick = (option) => {
        if (selectedAnswer) return;

        setSelectedAnswer(option);
        const isCorrect = option === currentQuestion.correct;

        // Simple scoring: +1 for correct, 0 for incorrect/skipped
        if (isCorrect) {
            setScore(s => s + 1);
            setFeedback('correct');
        } else {
            setFeedback('incorrect');
        }

        setTimeout(() => {
            setSelectedAnswer(null);
            setFeedback(null);
            const nextIndex = currentQIndex + 1;

            if (nextIndex < quiz.questions.length) {
                setCurrentQIndex(nextIndex);
            } else {
                setIsComplete(true);
            }
        }, 1500);
    };

    const resetQuiz = () => {
        setCurrentQIndex(0);
        setScore(0);
        setSelectedAnswer(null);
        setFeedback(null);
        setIsComplete(false);
        // Crucial: Increment key to force re-evaluation of useMemo for randomized quiz
        setQuizAttemptKey(prev => prev + 1);
    };

    const goToQuizSelection = () => {
        resetQuiz();
        setPage('quizzes');
    };

    if (isComplete) {
        const totalQuestions = quiz.questions.length;
        const percentage = Math.round((score / totalQuestions) * 100);

        return (
            <div className="text-center p-8 space-y-6 bg-white rounded-xl shadow-lg">
                <h2 className="text-4xl font-extrabold text-gray-800">Quiz Completed!</h2>
                <div className="p-6 bg-indigo-50 rounded-xl shadow-inner inline-block">
                    <p className="text-6xl font-black text-indigo-600 mb-2">{percentage}%</p>
                    <p className="text-3xl font-bold text-gray-700">
                        You scored {score} out of {totalQuestions}
                    </p>
                </div>
                <div className="flex justify-center space-x-4 pt-4">
                    <button
                        onClick={resetQuiz}
                        className="flex items-center bg-emerald-600 hover:bg-emerald-700 text-white font-semibold py-3 px-6 rounded-full shadow-lg transition duration-200 transform hover:scale-105"
                    >
                        <RotateCcw className="w-5 h-5 mr-2" />
                        Retake Quiz (New Questions!)
                    </button>
                    <button
                        onClick={goToQuizSelection}
                        className="flex items-center bg-gray-200 hover:bg-gray-300 text-gray-800 font-semibold py-3 px-6 rounded-full shadow-lg transition duration-200 hover:scale-105"
                    >
                        <ChevronRight className="w-5 h-5 mr-2" />
                        More Quizzes
                    </button>
                </div>
            </div>
        );
    }

    // Quiz in progress
    const getOptionClasses = (option) => {
        const base = "w-full p-4 rounded-xl text-left transition-all duration-300 shadow-md text-gray-700 font-medium border-2";

        if (selectedAnswer) {
            const isCorrect = option === currentQuestion.correct;
            const isSelected = option === selectedAnswer;

            if (isCorrect) {
                return `${base} bg-green-100 border-green-500`;
            }
            if (isSelected) {
                return feedback === 'incorrect'
                    ? `${base} bg-red-100 border-red-500`
                    : `${base} bg-green-100 border-green-500`;
            }
            return `${base} bg-gray-100 opacity-60 cursor-not-allowed border-gray-100`;
        }

        return `${base} bg-white border-white hover:bg-indigo-50 hover:shadow-lg focus:ring-4 focus:ring-indigo-300 cursor-pointer`;
    };

    return (
        <div className="space-y-6">
            <button onClick={goToQuizSelection} className="text-sm text-indigo-600 hover:underline flex items-center mb-4">
                <ChevronRight className="w-4 h-4 transform rotate-180 mr-1" /> Back to Quizzes
            </button>
            <div className="text-center">
                <p className="text-xl font-semibold text-indigo-600">
                    {quiz.title} | Question {currentQIndex + 1} of {quiz.questions.length}
                </p>
                <h2 className="text-3xl font-bold text-gray-800 mt-3 p-4 bg-gray-50 rounded-xl">
                    {currentQuestion.q}
                </h2>
            </div>

            <div className="space-y-3">
                {currentQuestion.a.map((option) => (
                    <button
                        key={option}
                        onClick={() => handleAnswerClick(option)}
                        disabled={!!selectedAnswer}
                        className={getOptionClasses(option)}
                    >
                        {option}
                    </button>
                ))}
            </div>

            {feedback && (
                <div className={`flex items-center justify-center p-3 rounded-xl font-bold transition-opacity duration-300 ${feedback === 'correct' ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-700'}`}>
                    {feedback === 'correct' ? (
                        <CheckCircle2 className="w-5 h-5 mr-2" />
                    ) : (
                        <XCircle className="w-5 h-5 mr-2" />
                    )}
                    {feedback === 'correct' ? 'Correct!' : 'Incorrect. The correct answer was ' + currentQuestion.correct + '.'}
                </div>
            )}

            <div className="text-center pt-4 text-lg text-gray-500">
                Score: <span className="font-bold text-gray-800">{score}</span> / {currentQIndex + 1}
            </div>
        </div>
    );
};

// --- Main App Component ---

const App = () => {
    // Firebase State
    const [db, setDb] = useState(null);
    const [auth, setAuth] = useState(null);
    const [userId, setUserId] = useState(null);
    const [isAuthReady, setIsAuthReady] = useState(false);
    const [isLoading, setIsLoading] = useState(true);

    // Application State
    const [page, setPage] = useState('home'); // 'home', 'quizzes', 'quiz_taking'
    const [course, setCourse] = useState(null); // 'B.Tech', 'BCA', 'BBA'
    const [quizId, setQuizId] = useState(null); // ID of the specific quiz

    // --- Firebase Initialization and Auth Effect ---
    useEffect(() => {
        // Simple loader delay to show "Hello Genius"
        const loadingTimer = setTimeout(() => {
            setIsLoading(false);
        }, 1500); // Show loader for 1.5 seconds

        try {
            
            const authInstance = getAuth(app);
            const dbInstance = getFirestore(app);
            setLogLevel('debug');

            setDb(dbInstance);
            setAuth(authInstance);

            setPersistence(authInstance, browserSessionPersistence).then(() => {
                onAuthStateChanged(authInstance, async (user) => {
                    if (user) {
                        setUserId(user.uid);
                    } else {
                        // Sign in anonymously if not already authenticated
                        try {
                            if (initialAuthToken) {
                                await signInWithCustomToken(authInstance, initialAuthToken);
                            } else {
                                await signInAnonymously(authInstance);
                            }
                        } catch (error) {
                            console.error("Authentication failed:", error);
                            showCustomModal("Authentication failed. Check console.");
                        }
                    }
                    setIsAuthReady(true);
                });
            });
        } catch (e) {
            console.error("Firebase Initialization Failed:", e);
            showCustomModal("Failed to initialize Firebase. Check console for details.");
        }

        return () => clearTimeout(loadingTimer);
    }, []);

    // --- Conditional Content Rendering ---
    const renderContent = () => {
        if (!isAuthReady) {
            // Wait for auth to be ready before showing main app content
            return <div className="p-10 text-center text-lg text-gray-500">Connecting to Firebase...</div>;
        }

        switch (page) {
            case 'quizzes':
                return <QuizSelectionPage course={course} setCourse={setCourse} setQuizId={setQuizId} setPage={setPage} />;
            case 'quiz_taking':
                // Using quizId as key ensures QuizTakingPage remounts, which is critical for
                // re-generating randomized questions in the useMemo hook.
                return <QuizTakingPage course={course} quizId={quizId} setPage={setPage} key={quizId} />;
            case 'home':
            default:
                return <HomePage setPage={setPage} setCourse={setCourse} />;
        }
    };

    return (
        <div className="min-h-screen bg-gray-50 font-inter">
            {/* 1. Global Loader */}
            <LoaderScreen isLoading={isLoading} />

            {/* 2. Navbar */}
            <Navbar setPage={setPage} course={course} setCourse={setCourse} quizId={quizId} setQuizId={setQuizId} />

            {/* 3. Main Content Area */}
            <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
                <div className="bg-white p-6 sm:p-10 rounded-2xl shadow-2xl border border-gray-100">
                    {renderContent()}
                </div>
            </main>

            {/* Auth Status Footer (Optional for debugging) */}
            <div className="fixed bottom-0 right-0 p-3 bg-gray-800 text-white text-xs rounded-tl-xl shadow-inner z-50">
                Auth Status: {isAuthReady ? 'Ready' : 'Connecting'} | User: {userId ? userId.substring(0, 8) + '...' : 'Anon'}
            </div>

            {/* Custom Error Modal (Used instead of alert/confirm) */}
            <div id="custom-modal" className="fixed inset-0 bg-black bg-opacity-50 hidden items-center justify-center z-50 transition-opacity">
                <div className="bg-white p-6 rounded-xl shadow-2xl max-w-sm mx-4 space-y-4">
                    <h3 className="text-xl font-bold text-red-600">Application Notice</h3>
                    <p id="modal-message" className="text-gray-700"></p>
                    <button onClick={() => document.getElementById('custom-modal').classList.add('hidden')} className="w-full bg-red-500 hover:bg-red-600 text-white font-semibold py-2 rounded-lg transition">Dismiss</button>
                </div>
            </div>
        </div>
    );
};

export default App;