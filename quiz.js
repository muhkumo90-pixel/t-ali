/* منطق الكويز: عرض الأسئلة، العدّاد التنازلي، التصحيح، ومراجعة الأخطاء */

(function () {
  "use strict";

  var LETTERS = ["أ", "ب", "ج", "د"];

  function ar(n) {
    return String(n);
  }

  function clock(seconds) {
    var m = Math.floor(seconds / 60);
    var s = seconds % 60;
    return (m < 10 ? "0" + m : String(m)) + ":" + (s < 10 ? "0" + s : String(s));
  }

  function el(tag, cls, text) {
    var node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text != null) node.textContent = text;
    return node;
  }

  var params = new URLSearchParams(window.location.search);
  var chapterId = parseInt(params.get("ch"), 10);
  var chapter = CHAPTERS.filter(function (c) { return c.id === chapterId; })[0];

  var host = document.getElementById("questionsHost");
  var resultHost = document.getElementById("resultHost");
  var actionsBar = document.getElementById("actionsBar");
  var finishBtn = document.getElementById("finishBtn");
  var hint = document.getElementById("hint");
  var timerBox = document.getElementById("timer");
  var timerText = document.getElementById("timerText");
  var progressText = document.getElementById("progressText");
  var progressFill = document.getElementById("progressFill");
  var progressWrap = document.getElementById("progressWrap");
  var quizTitle = document.getElementById("quizTitle");
  var main = document.getElementById("quizMain");

  if (!chapter) {
    quizTitle.textContent = "الفصل غير موجود";
    host.innerHTML =
      '<div class="error-box"><h2>لم نجد هذا الفصل</h2>' +
      '<p>الرابط الذي فتحته لا يشير إلى فصل من فصول المقرر. ارجع إلى الصفحة الرئيسية واختر الفصل من الكروت.</p>' +
      '<a class="btn" href="index.html" style="--accent:#8b1635">العودة إلى الفصول</a></div>';
    actionsBar.hidden = true;
    timerBox.hidden = true;
    progressWrap.hidden = true;
    return;
  }

  document.title = "كويز " + chapter.label + " – " + chapter.title;
  quizTitle.textContent = "كويز " + chapter.label + " · " + chapter.title;

  var total = chapter.questions.length;
  var answers = new Array(total).fill(null);
  var finished = false;
  var remaining = QUIZ_MINUTES * 60;
  var ticker = null;

  /* ---------- عرض الأسئلة ---------- */

  var cards = [];

  function buildQuestion(q, index) {
    var card = el("div", "q-card");
    card.id = "q" + index;
    card.dataset.index = index;

    var head = el("div", "q-head");
    head.appendChild(el("span", "q-num", ar(index + 1)));

    var body = el("div");
    var text = el("p", "q-text", q.q);
    body.appendChild(text);
    body.appendChild(el("span", "q-type", q.type === "tf" ? "صح أو خطأ" : "اختيار من متعدد"));
    head.appendChild(body);
    card.appendChild(head);

    var opts = el("div", "opts" + (q.type === "tf" ? " tf" : ""));

    function makeOption(label, value, keyText) {
      var b = el("button", "opt");
      b.type = "button";
      b.setAttribute("aria-pressed", "false");
      if (keyText) b.appendChild(el("span", "key", keyText));
      b.appendChild(el("span", "opt-label", label));
      b.addEventListener("click", function () { select(index, value, opts); });
      return b;
    }

    if (q.type === "tf") {
      opts.appendChild(makeOption("صح", true, "✓"));
      opts.appendChild(makeOption("خطأ", false, "✕"));
    } else {
      q.options.forEach(function (label, i) {
        opts.appendChild(makeOption(label, i, LETTERS[i]));
      });
    }

    card.appendChild(opts);
    cards.push(card);
    return card;
  }

  function select(index, value, optsBox) {
    if (finished) return;
    answers[index] = value;
    Array.prototype.forEach.call(optsBox.children, function (btn, i) {
      var isTrue = chapter.questions[index].type === "tf" ? (i === 0) === value : i === value;
      btn.setAttribute("aria-pressed", isTrue ? "true" : "false");
    });
    cards[index].classList.add("is-answered");
    updateProgress();
  }

  function updateProgress() {
    var done = answers.filter(function (a) { return a !== null; }).length;
    progressText.textContent = ar(done) + " من " + ar(total);
    progressFill.style.width = (done / total * 100) + "%";
    if (done === 0) {
      hint.textContent = "لم تجب عن أي سؤال بعد.";
    } else if (done < total) {
      hint.innerHTML = "أجبت عن <strong>" + ar(done) + "</strong> من <strong>" + ar(total) + "</strong> أسئلة. يتبقى " + ar(total - done) + ".";
    } else {
      hint.innerHTML = "أجبت عن جميع الأسئلة. راجع إجاباتك ثم اضغط «إنهاء الكويز».";
    }
  }

  // عنوان مجموعة صح/خطأ
  var g1 = el("div", "group-title");
  g1.appendChild(document.createTextNode("أولاً: أسئلة صح أو خطأ"));
  g1.appendChild(el("span", "count", "5 أسئلة"));
  host.appendChild(g1);

  var tfCards = chapter.questions.map(function (q, i) { return { q: q, i: i }; }).filter(function (o) { return o.q.type === "tf"; });
  tfCards.forEach(function (o) { host.appendChild(buildQuestion(o.q, o.i)); });

  var g2 = el("div", "group-title");
  g2.appendChild(document.createTextNode("ثانياً: أسئلة الاختيار من متعدد"));
  g2.appendChild(el("span", "count", "5 أسئلة"));
  host.appendChild(g2);

  chapter.questions.forEach(function (q, i) {
    if (q.type === "mcq") host.appendChild(buildQuestion(q, i));
  });

  updateProgress();

  /* ---------- العدّاد التنازلي ---------- */

  var timeFill = document.getElementById("timeFill");
  var TIME_TOTAL = QUIZ_MINUTES * 60;

  function paintTimer() {
    var m = Math.floor(remaining / 60);
    var s = remaining % 60;
    timerText.textContent = clock(remaining);
    var warning = remaining <= 120 && remaining > 60;
    var danger = remaining <= 60;
    timerBox.classList.toggle("is-warning", warning);
    timerBox.classList.toggle("is-danger", danger);
    timerBox.setAttribute("aria-label", "الوقت المتبقي " + ar(m) + " دقيقة و" + ar(s) + " ثانية");
    if (timeFill) {
      timeFill.style.width = Math.max(0, (remaining / TIME_TOTAL) * 100) + "%";
      timeFill.classList.toggle("is-warning", warning);
      timeFill.classList.toggle("is-danger", danger);
    }
  }

  function startTimer() {
    paintTimer();
    ticker = setInterval(function () {
      remaining -= 1;
      if (remaining <= 0) {
        remaining = 0;
        paintTimer();
        clearInterval(ticker);
        ticker = null;
        submit(true);
        return;
      }
      paintTimer();
    }, 1000);
  }

  startTimer();

  /* ---------- الإنهاء والتصحيح ---------- */

  function labelOf(q, value) {
    if (value === null) return "لم تُجب عن هذا السؤال";
    if (q.type === "tf") return value ? "صح" : "خطأ";
    return q.options[value];
  }

  function correctLabel(q) {
    if (q.type === "tf") return q.answer ? "صح" : "خطأ";
    return q.options[q.answer];
  }

  function submit(auto) {
    if (finished) return;
    finished = true;
    if (ticker) { clearInterval(ticker); ticker = null; }

    var unanswered = answers.filter(function (a) { return a === null; }).length;

    if (!auto && unanswered > 0) {
      var msg = "لم تجب عن " + ar(unanswered) + " من الأسئلة. هل تريد إنهاء الكويز الآن؟ ستُحسب الأسئلة غير المجابة خطأ.";
      if (!window.confirm(msg)) {
        finished = false;
        if (!ticker && remaining > 0) startTimer();
        return;
      }
    }

    var score = 0;
    var wrong = [];
    chapter.questions.forEach(function (q, i) {
      if (answers[i] === q.answer) score += 1;
      else wrong.push(i);
    });

    timerBox.classList.remove("is-warning", "is-danger");
    timerText.textContent = auto ? "انتهى الوقت" : "تم الإنهاء";
    timerBox.classList.add(auto ? "is-danger" : "is-warning");
    if (!auto) { timerBox.classList.remove("is-danger"); }

    host.hidden = true;
    actionsBar.hidden = true;
    var intro = document.querySelector(".quiz-intro");
    if (intro) intro.hidden = true;
    resultHost.hidden = false;
    resultHost.innerHTML = "";

    var pct = Math.round((score / total) * 100);
    var wrap = el("div", "result");

    var card = el("div", "score-card");
    var ring = el("div", "ring");
    ring.innerHTML =
      '<svg viewBox="0 0 120 120" aria-hidden="true">' +
      '<circle class="track" cx="60" cy="60" r="52" fill="none" stroke-width="10"/>' +
      '<circle class="bar" cx="60" cy="60" r="52" fill="none" stroke-width="10" ' +
      'stroke-dasharray="' + (2 * Math.PI * 52).toFixed(1) + '" stroke-dashoffset="' + (2 * Math.PI * 52).toFixed(1) + '"/>' +
      "</svg>" +
      '<div class="ring-label"><div><div class="pct">' + ar(pct) + "%</div>" +
      '<div class="of">' + ar(score) + " من " + ar(total) + "</div></div></div>";
    card.appendChild(ring);

    var body = el("div", "score-body");
    var head = el("h2", null, auto ? "انتهى الوقت" : "نتيجتك في " + chapter.label);
    body.appendChild(head);

    var line;
    if (score === total) line = "ممتاز، أجبت عن جميع الأسئلة إجابة صحيحة. أنت جاهز لهذا الفصل.";
    else if (pct >= 80) line = "نتيجة جيدة جداً. بقيت أسئلة قليلة تحتاج مراجعة سريعة قبل الميدتيرم.";
    else if (pct >= 60) line = "نتيجة مقبولة، لكن هناك أسئلة تحتاج إلى تثبيت. راجع الشرح أدناه ثم أعد الكويز.";
    else line = "تحتاج إلى مراجعة الفصل مرة أخرى. اقرأ شرح الأخطاء أدناه ثم أعد الكويز، وستلاحظ الفرق.";
    if (auto) line = "انتهى الوقت قبل إنهاء جميع الأسئلة، وحُسب ما لم تُجب عنه خطأً. " + line;
    body.appendChild(el("p", null, line));

    var facts = el("ul", "score-facts");
    facts.innerHTML =
      "<li>الإجابات الصحيحة: <b>" + ar(score) + "</b></li>" +
      "<li>الأخطاء: <b>" + ar(total - score) + "</b></li>" +
      "<li>الأسئلة غير المجابة: <b>" + ar(unanswered) + "</b></li>";
    body.appendChild(facts);
    card.appendChild(body);
    wrap.appendChild(card);

    if (wrong.length === 0) {
      var perfect = el("div", "perfect", "ما من سؤال خاطئ في هذا الكويز. راجع الفصل القادم عندما تكون مستعداً.");
      wrap.appendChild(perfect);
    } else {
      var rHead = el("div", "review-head");
      rHead.appendChild(el("h3", null, "مراجعة الأسئلة التي أخطأت فيها"));
      rHead.appendChild(el("span", "count", ar(wrong.length) + " أسئلة"));
      wrap.appendChild(rHead);

      wrong.forEach(function (i) {
        var q = chapter.questions[i];
        var rc = el("div", "review-card");

        var rq = el("p", "rq");
        rq.appendChild(el("span", "idx", ar(i + 1)));
        rq.appendChild(document.createTextNode(q.q));
        rc.appendChild(rq);

        var rows = el("div", "ans-row");

        var bad = el("div", "ans bad");
        bad.appendChild(el("span", "lbl", "إجابتك:"));
        bad.appendChild(el("span", null, labelOf(q, answers[i])));
        rows.appendChild(bad);

        var good = el("div", "ans good");
        good.appendChild(el("span", "lbl", "الإجابة الصحيحة:"));
        good.appendChild(el("span", null, correctLabel(q)));
        rows.appendChild(good);

        rc.appendChild(rows);

        var why = el("div", "why");
        why.appendChild(el("span", "lbl", "لماذا: "));
        why.appendChild(document.createTextNode(q.explain));
        why.appendChild(document.createElement("br"));
        why.appendChild(el("span", "ref", "المصدر: " + chapter.label + " — " + q.ref));
        rc.appendChild(why);

        wrap.appendChild(rc);
      });
    }

    var acts = el("div", "result-actions");
    var again = el("button", "btn", "إعادة الكويز");
    again.type = "button";
    again.style.setProperty("--accent", chapter.accent);
    again.addEventListener("click", function () { window.location.reload(); });
    acts.appendChild(again);

    var back = el("a", "btn btn-ghost", "العودة إلى الفصول");
    back.href = "index.html";
    acts.appendChild(back);

    var next = CHAPTERS.filter(function (c) { return c.id === chapter.id + 1; })[0];
    if (next) {
      var nextBtn = el("a", "btn btn-ghost", "كويز " + next.label);
      nextBtn.href = "quiz.html?ch=" + next.id;
      acts.appendChild(nextBtn);
    }

    wrap.appendChild(acts);
    resultHost.appendChild(wrap);

    // تحريك حلقة النتيجة
    requestAnimationFrame(function () {
      var bar = resultHost.querySelector(".bar");
      if (bar) bar.style.strokeDashoffset = String((2 * Math.PI * 52) * (1 - score / total));
    });

    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  finishBtn.addEventListener("click", function () { submit(false); });
})();
