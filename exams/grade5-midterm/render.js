(function () {
    function appendTextWithUnderline(container, text, underlinedText) {
        if (!underlinedText) {
            container.textContent = text;
            return;
        }

        const index = text.indexOf(underlinedText);
        if (index < 0) {
            container.textContent = text;
            return;
        }

        container.append(
            document.createTextNode(text.slice(0, index))
        );
        const underline = document.createElement("u");
        underline.textContent = underlinedText;
        container.append(underline, document.createTextNode(text.slice(index + underlinedText.length)));
    }

    function renderPassage(passage, container) {
        if (!passage) return;

        const box = document.createElement("aside");
        box.className = "reading-passage";
        const title = document.createElement("h3");
        title.textContent = passage.title;
        const text = document.createElement("p");
        text.textContent = passage.text;
        box.append(title, text);
        container.appendChild(box);
    }

    function renderOptions(question, container, questionIndex, answer, onAnswerChange) {
        const group = document.createElement("fieldset");
        group.className = "answer-options";
        const legend = document.createElement("legend");
        legend.className = "visually-hidden";
        legend.textContent = `Answers for question ${questionIndex + 1}`;
        group.appendChild(legend);

        const options = question.type === "true-false"
            ? [{ text: "True", key: "T" }, { text: "False", key: "F" }]
            : question.options.map((option, index) => ({
                text: typeof option === "string" ? option : option.text,
                underlined: typeof option === "string" ? "" : option.underlined,
                key: String(index)
            }));

        options.forEach((option, index) => {
            const label = document.createElement("label");
            label.className = "answer-option";
            const input = document.createElement("input");
            input.type = "radio";
            input.name = `question-${questionIndex}`;
            input.value = option.key;
            input.checked = question.type === "true-false"
                ? answer === (index === 0)
                : String(answer) === option.key;
            input.addEventListener("change", () => {
                if (input.checked) onAnswerChange(questionIndex, question.type === "true-false" ? index === 0 : index);
            });
            const marker = document.createElement("span");
            marker.className = "option-marker";
            marker.textContent = question.type === "true-false" ? option.key : String.fromCharCode(65 + index);
            const text = document.createElement("span");
            text.className = "option-text";
            appendTextWithUnderline(text, option.text, option.underlined);
            label.append(input, marker, text);
            group.appendChild(label);
        });

        container.appendChild(group);
    }

    function renderTextInput(question, container, questionIndex, answer, onAnswerChange) {
        const input = document.createElement(question.type === "sentence" ? "textarea" : "input");
        input.className = question.type === "sentence" ? "text-answer sentence-answer" : "text-answer";
        input.name = `question-${questionIndex}`;
        input.setAttribute("aria-label", `Your answer for question ${questionIndex + 1}`);
        if (question.type === "sentence") {
            input.rows = 3;
            input.placeholder = "Write the complete sentence";
        } else {
            input.type = "text";
            input.autocomplete = "off";
            input.placeholder = "Type your answer";
        }
        input.value = answer === null || answer === undefined ? "" : String(answer);
        input.addEventListener("input", () => onAnswerChange(questionIndex, input.value));
        container.appendChild(input);
    }

    function renderTransformation(question, container, questionIndex, answer, onAnswerChange) {
        const keyword = document.createElement("p");
        keyword.className = "given-keyword";
        keyword.append("Given word: ");
        const word = document.createElement("strong");
        word.textContent = question.keyword;
        keyword.appendChild(word);

        const sentence = document.createElement("p");
        sentence.className = "transformation-sentence";
        const prefix = document.createElement("span");
        prefix.textContent = question.prefix;
        const input = document.createElement("input");
        input.className = "text-answer inline-answer";
        input.type = "text";
        input.name = `question-${questionIndex}`;
        input.setAttribute("aria-label", `Complete the sentence for question ${questionIndex + 1}`);
        input.placeholder = "your answer";
        input.value = answer === null || answer === undefined ? "" : String(answer);
        input.addEventListener("input", () => onAnswerChange(questionIndex, input.value));
        const suffix = document.createElement("span");
        suffix.textContent = question.suffix;
        sentence.append(prefix, input, suffix);
        container.append(keyword, sentence);
    }

    function renderQuestion(question, questionIndex, totalQuestions, answer, onAnswerChange) {
        const card = document.createElement("article");
        card.className = "question-card surface";

        const section = document.createElement("p");
        section.className = "section-label";
        section.textContent = question.sectionTitle;
        const instruction = document.createElement("p");
        instruction.className = "question-instruction";
        instruction.textContent = question.instruction;
        const heading = document.createElement("h2");
        heading.className = "question-title";
        heading.textContent = `Question ${questionIndex + 1} of ${totalQuestions}`;
        const prompt = document.createElement("p");
        prompt.className = "question-prompt";
        prompt.textContent = question.prompt;

        card.append(section, instruction);
        renderPassage(question.passage, card);
        card.append(heading, prompt);

        if (question.type === "multiple-choice" || question.type === "true-false") {
            renderOptions(question, card, questionIndex, answer, onAnswerChange);
        } else if (question.type === "transformation") {
            renderTransformation(question, card, questionIndex, answer, onAnswerChange);
        } else {
            renderTextInput(question, card, questionIndex, answer, onAnswerChange);
        }

        return card;
    }

    window.ExamRenderer = { renderQuestion };
})();
