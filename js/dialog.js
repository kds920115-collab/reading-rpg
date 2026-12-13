// 아래쪽 대화창. 두 종류의 문구를 다룹니다.
//   대기 문구   setAmbient(text) — 독서 중 문구처럼 알아서 바뀌는 문구. 이벤트가 없을 때 보입니다.
//   이벤트 문구 say(text)        — 레벨업, 작품 발견처럼 순서대로 읽는 문구. 줄을 서서 하나씩 나옵니다.
// 이벤트 문구는 대화창을 누르거나 일정 시간이 지나면 다음으로 넘어갑니다.

export class Dialog {
  /**
   * @param els  { box, typed, rest, live, next, choices } 대화창을 이루는 요소들
   * @param opts { typeSpeedMs, autoAdvanceSec, onIdle } onIdle 은 이벤트 문구가 모두 끝났을 때 불립니다.
   */
  constructor(els, { typeSpeedMs = 30, autoAdvanceSec = 6, onIdle = () => {} } = {}) {
    this.els = els;
    const calm = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
    this.typeSpeedMs = calm ? 0 : typeSpeedMs;
    this.autoAdvanceSec = autoAdvanceSec;
    this.onIdle = onIdle;
    this.queue = [];
    this.current = null;
    this.ambient = "";
    this.ambientNote = "";
    this.ambientTone = "";
    this.ambientShow = null;
    this.typing = null;
    this.auto = null;
  }

  /** 이벤트 문구가 보이는 중이거나 기다리는 중인지 */
  get busy() {
    return Boolean((this.current && !this.current.ambient) || this.queue.length);
  }

  /**
   * @param note       문구 아래에 작은 글씨로 붙는 줄(글귀의 출처 등). 없으면 비워 둡니다.
   * @param opts.tone  대화창의 꾸밈("rare", "legend"). 없으면 평소 모양
   * @param opts.onShow 이 문구가 처음 화면에 나오는 순간 한 번만 실행할 일(이벤트 문구에 가려 있었으면 나올 때)
   */
  setAmbient(text, note = "", { tone = "", onShow = null } = {}) {
    // 지금 보이는 대기 문구와 같으면 처음부터 다시 찍지 않습니다.
    const same = this.current && this.current.ambient && this.current.text === text && (this.current.note || "") === note && (this.current.tone || "") === tone;
    this.ambient = text;
    this.ambientNote = note;
    this.ambientTone = tone;
    let fired = false;
    this.ambientShow = onShow
      ? () => {
          if (fired) return;
          fired = true;
          onShow();
        }
      : null;
    if (!this.busy && !same) this._show(this._ambientItem());
  }

  _ambientItem() {
    return { text: this.ambient, note: this.ambientNote, tone: this.ambientTone, onShow: this.ambientShow, ambient: true };
  }

  /**
   * 이벤트 문구를 줄 끝에 세웁니다.
   * @param opts.onShow    이 문구가 화면에 나오는 순간 실행할 일
   * @param opts.choices   [{ label, value }] 선택지를 주면 고를 때까지 넘어가지 않습니다.
   * @param opts.onChoice  선택한 value 를 받는 함수
   */
  say(text, opts = {}) {
    this.queue.push({ text, ...opts });
    if (!this.current || this.current.ambient) this._next();
  }

  /** 대화창을 눌렀을 때: 글자가 찍히는 중이면 한 번에 보여 주고, 다 나왔으면 다음 문구로. */
  tap() {
    if (!this.current) return;
    if (this.typing) {
      this._finishTyping();
      return;
    }
    if (this.current.ambient || this.current.choices) return;
    this._next();
  }

  /** 기다리는 문구를 모두 지우고 대기 문구로 돌아갑니다. text 를 주면 대기 문구도 함께 바꿉니다. */
  clear(text = this.ambient) {
    this._stopTimers();
    this.queue = [];
    this.current = null;
    this.ambient = text;
    this.ambientNote = "";
    this.ambientTone = "";
    this.ambientShow = null;
    this._show({ text, ambient: true });
  }

  _stopTimers() {
    clearInterval(this.typing);
    clearTimeout(this.auto);
    this.typing = null;
    this.auto = null;
  }

  _next() {
    this._stopTimers();
    const item = this.queue.shift();
    if (item) {
      this._show(item);
      return;
    }
    this.current = null;
    this.onIdle();
    this._show(this._ambientItem());
  }

  _show(item) {
    this._stopTimers();
    this.current = item;
    const { typed, rest, live, next, choices } = this.els;
    next.hidden = true;
    choices.hidden = true;
    choices.replaceChildren();
    live.textContent = item.note ? `${item.text} (${item.note})` : item.text;
    if (this.els.box && this.els.box.dataset) this.els.box.dataset.tone = item.tone || "";
    if (this.els.note) {
      this.els.note.textContent = item.note || "";
      this.els.note.hidden = !item.note;
    }
    if (item.onShow) item.onShow();

    const chars = Array.from(item.text);
    if (!this.typeSpeedMs || chars.length === 0) {
      typed.textContent = item.text;
      rest.textContent = "";
      this._shown();
      return;
    }
    // 아직 찍히지 않은 글자도 보이지 않게 자리를 잡아 두어, 찍히는 동안 줄이 바뀌며 흔들리지 않게 합니다.
    let count = 0;
    typed.textContent = "";
    rest.textContent = item.text;
    this.typing = setInterval(() => {
      count += 1;
      typed.textContent = chars.slice(0, count).join("");
      rest.textContent = chars.slice(count).join("");
      if (count >= chars.length) this._finishTyping();
    }, this.typeSpeedMs);
  }

  _finishTyping() {
    clearInterval(this.typing);
    this.typing = null;
    this.els.typed.textContent = this.current.text;
    this.els.rest.textContent = "";
    this._shown();
  }

  _shown() {
    const item = this.current;
    if (item.ambient) return;

    if (item.choices) {
      const { choices } = this.els;
      for (const choice of item.choices) {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "chip";
        button.textContent = choice.label;
        button.addEventListener("click", (event) => {
          event.stopPropagation();
          if (this.current !== item) return;
          if (item.onChoice) item.onChoice(choice.value);
          this._next();
        });
        choices.append(button);
      }
      choices.hidden = false;
      return;
    }

    this.els.next.hidden = false;
    if (this.autoAdvanceSec > 0) {
      this.auto = setTimeout(() => {
        if (this.current === item) this._next();
      }, this.autoAdvanceSec * 1000);
    }
  }
}
