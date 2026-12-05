"use strict";
const bidA = 92000;
const bidB = 104000;
/** Return comparable totals, in dollars, for a validated whole-dollar allowance. */
function levelBids(allowance) {
  if (!Number.isSafeInteger(allowance) || allowance < 0 || allowance > 999999) {
    throw new RangeError("Enter a whole-dollar allowance between $0 and $999,999.");
  }
  const a = bidA + allowance;
  const gap = Math.abs(a - bidB);
  return { a, b: bidB, gap, winner: a < bidB ? "A" : a > bidB ? "B" : null };
}
if (typeof module === "object") module.exports = { levelBids };
if (typeof document !== "undefined") {
  const input = document.querySelector("#allowance");
  const verdict = document.querySelector("#verdict");
  const adjustment = document.querySelector("#adjustment");
  const total = document.querySelector("#total-a");
  const dollar = new Intl.NumberFormat("en-US", {
    style: "currency", currency: "USD", maximumFractionDigits: 0,
  }).format;
  function update() {
    try {
      const { a, gap, winner } = levelBids(input.valueAsNumber);
      input.removeAttribute("aria-invalid");
      verdict.classList.remove("error");
      adjustment.textContent = "+" + dollar(input.valueAsNumber);
      total.textContent = dollar(a);
      verdict.textContent = winner
        ? "Bid " + winner + " is " + dollar(gap) + " lower on comparable scope."
        : "Both bids are equal on comparable scope.";
    } catch (e) {
      input.setAttribute("aria-invalid", "true");
      verdict.classList.add("error");
      adjustment.textContent = total.textContent = "—";
      verdict.textContent = e.message;
    }
  }
  input.addEventListener("input", update);
  document.querySelector("#default").addEventListener("click", () => {
    input.value = "15000";
    update();
  });
  update();
}
