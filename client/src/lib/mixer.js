// Passes on what is mixed, one piece at a time. It runs beside the mixing, so it has no other work.
registerProcessor('take', class extends AudioWorkletProcessor {
  constructor({ processorOptions: { piece } }) {
    super();
    this.piece = piece;
    this.on = true;
    this.port.onmessage = () => { this.on = false; };
    this.fresh();
  }
  fresh() {
    this.two = [new Float32Array(this.piece), new Float32Array(this.piece)];
    this.n = 0;
  }
  process([[left, right]]) {
    if (left) {
      this.two[0].set(left, this.n);
      this.two[1].set(right || left, this.n);
    }
    this.n += 128;
    if (this.n >= this.piece) {
      this.port.postMessage(this.two, this.two.map((x) => x.buffer));
      this.fresh();
    }
    return this.on;
  }
});
