(function () {
    const dataPath = "../../assets/data/grade5/global-success-midterm.json";
    const startScreen = document.getElementById("startScreen");
    const examScreen = document.getElementById("examScreen");
    const resultsScreen = document.getElementById("resultsScreen");
    const startForm = document.getElementById("studentForm");
    const startButton = document.getElementById("startButton");
    const loadStatus = document.getElementById("loadStatus");
    const questionContainer = document.getElementById("questionContainer");
    const questionNavigator = document.getElementById("questionNavigator");
    const timerElement = document.getElementById("timer");
    const timerBar = document.getElementById("timerBar");
    const timerWarning = document.getElementById("timerWarning");
    const previousButton = document.getElementById("previousButton");
    const nextButton = document.getElementById("nextButton");
    const submitButton = document.getElementById("submitButton");
    const progressSummary = document.getElementById("progressSummary");
    const questionPosition = document.getElementById("questionPosition");

    let exam;
    let questions = [];
    let answers = [];
    let currentIndex = 0;
    let student = { name: "", className: "" };
    let submitted = false;
    let timerInterval = null;
    let deadline = 0;

    function setLoadStatus(message, isError) {
        loadStatus.textContent = message;
        loadStatus.classList.toggle("error", Boolean(isError));
    }

    function flattenQuestions(data) {
        if (!Array.isArray(data.sections)) return [];
        return data.sections.flatMap(section => section.questions.map(question => ({
            ...question,
            sectionId: section.id,
            sectionTitle: section.title,
            instruction: section.instruction,
            passage: section.passage || null
        })));
    }

    async function loadExam() {
        try {
            const response = await fetch(dataPath);
            if (!response.ok) throw new Error(`Unable to load exam data (${response.status}).`);
            exam = await response.json();
            questions = flattenQuestions(exam);
            if (!questions.length) throw new Error("The exam data contains no questions.");
            document.title = exam.title;
            document.getElementById("examTitle").textContent = exam.title;
            startButton.disabled = false;
            setLoadStatus(`${questions.length} questions ready.`, false);
        } catch (error) {
            setLoadStatus(`The exam could not be loaded. ${error.message}`, true);
        }
    }

    function answerIsPresent(answer) {
        return answer !== null && answer !== undefined && String(answer).trim() !== "";
    }

    function updateProgress() {
        const answered = answers.filter(answerIsPresent).length;
        progressSummary.textContent = `${answered} of ${questions.length} answered`;
        questionPosition.textContent = `Question ${currentIndex + 1} of ${questions.length}`;
    }

    function renderNavigator(container, reviewMode) {
        container.replaceChildren();
        questions.forEach((question, index) => {
            const button = document.createElement("button");
            button.type = "button";
            button.className = "nav-question";
            button.textContent = String(index + 1);
            button.setAttribute("aria-label", `Question ${index + 1}: ${reviewMode ? reviewData[index].status : answerIsPresent(answers[index]) ? "answered" : "not answered"}`);

            if (reviewMode) {
                button.classList.add(reviewData[index].status);
            } else if (answerIsPresent(answers[index])) {
                button.classList.add("answered");
            } else {
                button.classList.add("unanswered");
            }

            if (!reviewMode && index === currentIndex) {
                button.classList.add("current");
                button.setAttribute("aria-current", "step");
            }

            button.addEventListener("click", () => {
                if (reviewMode) {
                    document.querySelector(`[data-review-index="${index}"]`)?.scrollIntoView({ behavior: "smooth", block: "start" });
                    return;
                }
                currentIndex = index;
                showQuestion();
            });
            container.appendChild(button);
        });
    }

    function updateNavigation() {
        previousButton.disabled = currentIndex === 0;
        previousButton.hidden = currentIndex === 0;
        nextButton.hidden = currentIndex === questions.length - 1;
        submitButton.hidden = false;
    }

    function setAnswer(index, answer) {
        answers[index] = answer;
        renderNavigator(questionNavigator, false);
        updateProgress();
    }

    function showQuestion() {
        questionContainer.replaceChildren(
            window.ExamRenderer.renderQuestion(
                questions[currentIndex],
                currentIndex,
                questions.length,
                answers[currentIndex],
                setAnswer
            )
        );
        renderNavigator(questionNavigator, false);
        updateProgress();
        updateNavigation();
    }

    function formatTime(seconds) {
        const minutes = Math.floor(seconds / 60);
        const remainder = seconds % 60;
        return `${String(minutes).padStart(2, "0")}:${String(remainder).padStart(2, "0")}`;
    }

    function updateTimer() {
        const remaining = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
        timerElement.textContent = formatTime(remaining);
        const warning = remaining > 0 && remaining <= 5 * 60;
        timerWarning.hidden = !warning;
        timerBar.classList.toggle("warning", warning);
        if (remaining === 0) submitExam(true);
    }

    function startTimer() {
        deadline = Date.now() + exam.durationMinutes * 60 * 1000;
        updateTimer();
        timerInterval = window.setInterval(updateTimer, 1000);
    }

    function normalizeText(value) {
        return String(value)
            .trim()
            .toLowerCase()
            .replace(/[’‘]/g, "'")
            .replace(/\s+/g, " ");
    }

    function normalizeSentence(value) {
        return normalizeText(value).replace(/[.!?;:,]/g, "").replace(/\s+/g, " ");
    }

    function gradeQuestion(question, answer) {
        if (!answerIsPresent(answer)) return false;
        if (question.type === "multiple-choice") return Number(answer) === question.correctIndex;
        if (question.type === "true-false") return answer === question.correctAnswer;
        const normalizeAnswer = question.type === "fill" ? normalizeText : normalizeSentence;
        return question.acceptedAnswers.some(expected => normalizeAnswer(expected) === normalizeAnswer(answer));
    }

    function answerText(question, answer) {
        if (!answerIsPresent(answer)) return "Not answered";
        if (question.type === "multiple-choice") {
            const option = question.options[Number(answer)];
            const text = typeof option === "string" ? option : option.text;
            return `${String.fromCharCode(65 + Number(answer))}. ${text}`;
        }
        if (question.type === "true-false") return answer ? "True (T)" : "False (F)";
        return String(answer).trim();
    }

    function correctAnswerText(question) {
        if (question.type === "multiple-choice") {
            const option = question.options[question.correctIndex];
            const text = typeof option === "string" ? option : option.text;
            return `${String.fromCharCode(65 + question.correctIndex)}. ${text}`;
        }
        if (question.type === "true-false") return question.correctAnswer ? "True (T)" : "False (F)";
        if (question.type === "transformation") {
            return `${question.prefix}${question.acceptedAnswers[0]}${question.suffix}`;
        }
        return question.acceptedAnswers.join(" / ");
    }

    function originalQuestionText(question) {
        if (question.type !== "transformation") return question.prompt;
        return `${question.prompt} Given word: ${question.keyword}. ${question.prefix}__________${question.suffix}`;
    }

    function createReviewData() {
        return questions.map((question, index) => {
            const answer = answers[index];
            const answered = answerIsPresent(answer);
            const correct = answered && gradeQuestion(question, answer);
            return {
                question,
                index,
                answered,
                correct,
                status: !answered ? "unanswered" : correct ? "correct" : "incorrect",
                studentAnswer: question.type === "transformation" && answered
                    ? `${question.prefix}${String(answer).trim()}${question.suffix}`
                    : answerText(question, answer),
                correctAnswer: correctAnswerText(question)
            };
        });
    }

    let reviewData = [];

    function appendReviewText(card, label, value) {
        const row = document.createElement("p");
        row.className = "review-answer";
        const strong = document.createElement("strong");
        strong.textContent = `${label}: `;
        row.append(strong, document.createTextNode(value));
        card.appendChild(row);
    }

    function appendOptionText(container, option) {
        const text = typeof option === "string" ? option : option.text;
        const underlined = typeof option === "string" ? "" : option.underlined;
        const index = underlined ? text.indexOf(underlined) : -1;
        if (index < 0) {
            container.textContent = text;
            return;
        }

        container.append(document.createTextNode(text.slice(0, index)));
        const underline = document.createElement("u");
        underline.textContent = underlined;
        container.append(underline, document.createTextNode(text.slice(index + underlined.length)));
    }

    function renderReview() {
        const container = document.getElementById("reviewContainer");
        container.replaceChildren();
        reviewData.forEach(review => {
            const card = document.createElement("article");
            card.className = `review-card ${review.status}`;
            card.dataset.reviewIndex = String(review.index);
            const heading = document.createElement("h3");
            heading.textContent = `Question ${review.index + 1} · ${review.question.sectionId}`;
            const prompt = document.createElement("p");
            prompt.className = "review-prompt";
            prompt.textContent = originalQuestionText(review.question);
            card.append(heading, prompt);

            if (review.question.passage) {
                const passage = document.createElement("details");
                passage.className = "review-passage";
                const summary = document.createElement("summary");
                summary.textContent = review.question.passage.title;
                const text = document.createElement("p");
                text.textContent = review.question.passage.text;
                passage.append(summary, text);
                card.appendChild(passage);
            }
            if (review.question.type === "multiple-choice") {
                const options = document.createElement("ul");
                options.className = "review-options";
                review.question.options.forEach((option, optionIndex) => {
                    const item = document.createElement("li");
                    const marker = document.createElement("strong");
                    marker.textContent = `${String.fromCharCode(65 + optionIndex)}. `;
                    const text = document.createElement("span");
                    appendOptionText(text, option);
                    item.append(marker, text);
                    options.appendChild(item);
                });
                card.appendChild(options);
            }

            appendReviewText(card, "Your answer", review.studentAnswer);
            appendReviewText(card, "Correct answer", review.correctAnswer);
            appendReviewText(
                card,
                "Explanation",
                review.question.explanation || "No explanation was provided in the supplied answer key."
            );
            container.appendChild(card);
        });
    }

    function showResults(automatic) {
        const correct = reviewData.filter(item => item.correct).length;
        const unanswered = reviewData.filter(item => !item.answered).length;
        const incorrect = reviewData.length - correct - unanswered;
        const percentage = correct / reviewData.length * 100;
        const score = correct / reviewData.length * 10;

        document.getElementById("submissionMessage").textContent = automatic
            ? "The time limit ended and your exam was submitted automatically."
            : "Your answers have been submitted.";
        document.getElementById("resultName").textContent = student.name;
        document.getElementById("resultClass").textContent = student.className;
        document.getElementById("resultScore").textContent = score.toFixed(1);
        document.getElementById("resultPercentage").textContent = `${percentage.toFixed(1)}%`;
        document.getElementById("correctCount").textContent = String(correct);
        document.getElementById("incorrectCount").textContent = String(incorrect);
        document.getElementById("unansweredCount").textContent = String(unanswered);
        renderNavigator(document.getElementById("reviewNavigator"), true);
        renderReview();
        examScreen.hidden = true;
        resultsScreen.hidden = false;
        window.scrollTo({ top: 0, behavior: "smooth" });
    }

    function submitExam(automatic) {
        if (submitted) return;
        if (!automatic) {
            const unanswered = answers.filter(answer => !answerIsPresent(answer)).length;
            if (unanswered && !window.confirm(`You have ${unanswered} unanswered question${unanswered === 1 ? "" : "s"}. Submit your exam now?`)) {
                return;
            }
        }

        submitted = true;
        window.clearInterval(timerInterval);
        submitButton.disabled = true;
        reviewData = createReviewData();
        showResults(automatic);
    }

    startForm.addEventListener("submit", event => {
        event.preventDefault();
        if (submitted || !questions.length || !startForm.reportValidity()) return;
        student = {
            name: document.getElementById("studentName").value.trim(),
            className: document.getElementById("studentClass").value.trim()
        };
        answers = Array(questions.length).fill(null);
        currentIndex = 0;
        startScreen.hidden = true;
        examScreen.hidden = false;
        showQuestion();
        startTimer();
    });

    previousButton.addEventListener("click", () => {
        if (currentIndex > 0) {
            currentIndex -= 1;
            showQuestion();
        }
    });
    nextButton.addEventListener("click", () => {
        if (currentIndex < questions.length - 1) {
            currentIndex += 1;
            showQuestion();
        }
    });
    submitButton.addEventListener("click", () => submitExam(false));

    loadExam();
})();
