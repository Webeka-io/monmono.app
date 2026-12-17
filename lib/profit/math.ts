/** Integer inputs. Fractions stay exact until an explicit rounding boundary. */
function integer(x: number | bigint) {
  if (typeof x === "number" && !Number.isSafeInteger(x))
    throw new RangeError("Entier hors limites");
  return BigInt(x);
}
function abs(n: bigint) {
  return n < 0n ? -n : n;
}
function gcd(a: bigint, b: bigint): bigint {
  return b === 0n ? abs(a) : gcd(b, a % b);
}
type Value = number | bigint | Fraction;
function rational(n: Value) {
  return n instanceof Fraction ? n : new Fraction(n);
}
function toNumber(num: bigint) {
  const n = Number(num);
  if (!Number.isSafeInteger(n)) throw new RangeError("Résultat hors limites");
  return n;
}
export class Fraction {
  private readonly n: bigint;
  private readonly d: bigint;
  constructor(numerator: number | bigint, denominator: number | bigint = 1n) {
    const n = integer(numerator),
      d = integer(denominator);
    if (!d) throw new RangeError("Division par zéro");
    const divisor = gcd(n, d) * (d < 0n ? -1n : 1n);
    this.n = n / divisor;
    this.d = d / divisor;
  }
  get positive() {
    return this.n > 0n;
  }
  add(value: Value) {
    const v = rational(value);
    return new Fraction(this.n * v.d + v.n * this.d, this.d * v.d);
  }
  sub(value: Value) {
    return this.add(rational(value).mul(-1));
  }
  mul(value: Value) {
    const v = rational(value);
    return new Fraction(this.n * v.n, this.d * v.d);
  }
  div(value: Value) {
    const v = rational(value);
    return new Fraction(this.n * v.d, this.d * v.n);
  }
  ceil() {
    return toNumber(
      this.n > 0n ? (this.n + this.d - 1n) / this.d : this.n / this.d,
    );
  }
  round() {
    return toNumber(
      (this.n < 0n ? -1n : 1n) * ((2n * abs(this.n) + this.d) / (2n * this.d)),
    );
  }
}
export const sum = (values: Value[]) =>
  values.reduce<Fraction>((total, n) => total.add(n), new Fraction(0));
export const micros = (cents: number) => new Fraction(cents).mul(10000).round();
// Allocate each slice as a difference of rounded cumulative entitlements.
// Adjacent periods always add up to the exact original sum (even refunds).
export function prorate(
  amount: number,
  from: number,
  until: number,
  start: number,
  end: number,
) {
  if (until <= from || end <= start)
    throw new RangeError("Période incohérente");
  const accrued = (at: number) =>
    new Fraction(Math.max(0, Math.min(until, at) - from), until - from)
      .mul(amount)
      .round();
  return accrued(end) - accrued(start);
}
