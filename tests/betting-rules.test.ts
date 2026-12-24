import { strict as assert } from "node:assert";
import { test } from "node:test";
import { checkStake, parseStake, quoteSlip, quoteTicket } from "@/lib/rules";

// Executar com npx tsx --test tests/betting-rules.test.ts
test("o mínimo de R$ 2,00 é inclusivo e não se arredonda uma aposta menor", () => {
  for (const amount of [1.99, 1.999, "1,99", "1.999", "", null, -2, "R$ -2", "2,001", 2.001, Infinity]) {
    assert.ok(checkStake(parseStake(amount)), `valor inválido: ${amount}`);
  }
  for (const amount of [2, "2,00", "2.00", "2", 2.01, 5000]) {
    assert.equal(checkStake(parseStake(amount)), null);
  }
  assert.equal(checkStake(5000.01)?.code, "STAKE_MAX");
});

test("uma cotação de 1,60 não atende ao limite exclusivo", () => {
  assert.equal(quoteTicket([1.59], 2).allowed, false);
  assert.equal(quoteTicket([1.6], 2).allowed, false);
  assert.deepEqual(quoteTicket([1.61], 2), { allowed: true, totalOdds: 1.61, potentialReturn: 3.22 });
});

test("cada simples precisa atender à regra de forma independente", () => {
  assert.equal(quoteSlip("single", [1.6, 2.4], 2).validOdds, false);
  assert.deepEqual(quoteSlip("single", [1.61, 2.4], 2), {
    validOdds: true, totalOdds: null, totalStake: 4, potentialReturn: 8.02,
  });
});

test("uma múltipla considera a cotação combinada, truncada em centésimos", () => {
  assert.equal(quoteSlip("multiple", [1.25, 1.28], 2).validOdds, false);
  assert.equal(quoteSlip("multiple", [1.2, 1.34], 2).validOdds, false);
  assert.deepEqual(quoteSlip("multiple", [1.25, 1.29], 2), {
    validOdds: true, totalOdds: 1.61, totalStake: 2, potentialReturn: 3.22,
  });
  assert.equal(quoteSlip("multiple", [], 2).validOdds, false);
});
