import assert from "node:assert/strict";
import test from "node:test";
import {
  calculateAllocations,
  deriveMemberBalances,
  FinancialInvariantError,
  simplifyBalances,
} from "../src/domain/financial.js";

function amounts(
  allocations: ReturnType<typeof calculateAllocations>,
): Record<string, number> {
  return Object.fromEntries(
    allocations.map((allocation) => [allocation.userId, allocation.owedMinor]),
  );
}

function expectInvariant(code: string, action: () => unknown) {
  assert.throws(action, (error: unknown) => {
    assert.ok(error instanceof FinancialInvariantError);
    assert.equal(error.code, code);
    return true;
  });
}

test("equal splits conserve every minor unit with deterministic remainder order", () => {
  const allocation = calculateAllocations(100, "EQUAL", [
    { userId: "charlie" },
    { userId: "alice" },
    { userId: "bob" },
  ]);
  assert.deepEqual(amounts(allocation), { charlie: 33, alice: 34, bob: 33 });
  assert.equal(
    allocation.reduce((sum, item) => sum + item.owedMinor, 0),
    100,
  );
});

test("one minor unit is assigned deterministically without being lost", () => {
  const allocation = calculateAllocations(1, "EQUAL", [
    { userId: "charlie" },
    { userId: "alice" },
    { userId: "bob" },
  ]);
  assert.deepEqual(amounts(allocation), { charlie: 0, alice: 1, bob: 0 });
  assert.equal(allocation.reduce((sum, item) => sum + item.owedMinor, 0), 1);
});

test("exact splits accept only positive amounts that equal the total", () => {
  const allocation = calculateAllocations(12_345, "EXACT", [
    { userId: "alice", amountMinor: 10_000 },
    { userId: "bob", amountMinor: 2_345 },
  ]);
  assert.deepEqual(amounts(allocation), { alice: 10_000, bob: 2_345 });
  expectInvariant("EXACT_TOTAL_MISMATCH", () =>
    calculateAllocations(100, "EXACT", [
      { userId: "alice", amountMinor: 60 },
      { userId: "bob", amountMinor: 39 },
    ]),
  );
  expectInvariant("INVALID_INTEGER", () =>
    calculateAllocations(100, "EXACT", [
      { userId: "alice", amountMinor: 100 },
      { userId: "bob", amountMinor: 0 },
    ]),
  );
});

test("percentage splits require 10000 basis points and allocate exact pennies", () => {
  const allocation = calculateAllocations(101, "PERCENTAGE", [
    { userId: "alice", percentageBasisPoints: 5_000 },
    { userId: "bob", percentageBasisPoints: 5_000 },
  ]);
  assert.deepEqual(amounts(allocation), { alice: 51, bob: 50 });
  assert.deepEqual(
    allocation.map((item) => item.percentageBasisPoints),
    [5_000, 5_000],
  );
  expectInvariant("PERCENTAGE_TOTAL_MISMATCH", () =>
    calculateAllocations(101, "PERCENTAGE", [
      { userId: "alice", percentageBasisPoints: 4_999 },
      { userId: "bob", percentageBasisPoints: 5_000 },
    ]),
  );
});

test("share splits use integer weights and largest remainders", () => {
  const allocation = calculateAllocations(10, "SHARES", [
    { userId: "alice", shares: 1 },
    { userId: "bob", shares: 2 },
    { userId: "charlie", shares: 3 },
  ]);
  assert.deepEqual(amounts(allocation), { alice: 2, bob: 3, charlie: 5 });
  assert.equal(
    allocation.reduce((sum, item) => sum + item.owedMinor, 0),
    10,
  );
});

test("all split methods reject duplicates, missing participants, and unsafe totals", () => {
  expectInvariant("DUPLICATE_PARTICIPANT", () =>
    calculateAllocations(100, "EQUAL", [
      { userId: "alice" },
      { userId: "alice" },
    ]),
  );
  expectInvariant("NO_PARTICIPANTS", () =>
    calculateAllocations(100, "EQUAL", []),
  );
  expectInvariant("INVALID_INTEGER", () =>
    calculateAllocations(0, "EQUAL", [{ userId: "alice" }]),
  );
  expectInvariant("INVALID_INTEGER", () =>
    calculateAllocations(Number.MAX_SAFE_INTEGER + 1, "EQUAL", [
      { userId: "alice" },
    ]),
  );
});

test("derived balances conserve money and separate paid, owed, and net", () => {
  const balances = deriveMemberBalances(["alice", "bob", "charlie"], [
    {
      payerId: "alice",
      totalMinor: 10_001n,
      shares: [
        { userId: "alice", owedMinor: 3_334n },
        { userId: "bob", owedMinor: 3_334n },
        { userId: "charlie", owedMinor: 3_333n },
      ],
    },
    {
      payerId: "bob",
      totalMinor: 2_000n,
      shares: [
        { userId: "alice", owedMinor: 1_000n },
        { userId: "bob", owedMinor: 1_000n },
      ],
    },
  ]);
  assert.deepEqual(balances, [
    { userId: "alice", paidMinor: 10_001n, owedMinor: 4_334n, netMinor: 5_667n },
    { userId: "bob", paidMinor: 2_000n, owedMinor: 4_334n, netMinor: -2_334n },
    { userId: "charlie", paidMinor: 0n, owedMinor: 3_333n, netMinor: -3_333n },
  ]);
  assert.equal(
    balances.reduce((sum, balance) => sum + balance.netMinor, 0n),
    0n,
  );
});

test("derived balances fail closed for corrupted ledgers", () => {
  expectInvariant("DUPLICATE_LEDGER_MEMBER", () =>
    deriveMemberBalances(["alice", "alice"], []),
  );
  expectInvariant("DUPLICATE_STORED_SHARE", () =>
    deriveMemberBalances(["alice"], [
      {
        payerId: "alice",
        totalMinor: 100n,
        shares: [
          { userId: "alice", owedMinor: 50n },
          { userId: "alice", owedMinor: 50n },
        ],
      },
    ]),
  );
  expectInvariant("STORED_TOTAL_MISMATCH", () =>
    deriveMemberBalances(["alice", "bob"], [
      {
        payerId: "alice",
        totalMinor: 100n,
        shares: [
          { userId: "alice", owedMinor: 40n },
          { userId: "bob", owedMinor: 59n },
        ],
      },
    ]),
  );
  expectInvariant("PAYER_NOT_MEMBER", () =>
    deriveMemberBalances(["alice"], [
      {
        payerId: "bob",
        totalMinor: 100n,
        shares: [{ userId: "alice", owedMinor: 100n }],
      },
    ]),
  );
  expectInvariant("PARTICIPANT_NOT_MEMBER", () =>
    deriveMemberBalances(["alice"], [
      {
        payerId: "alice",
        totalMinor: 100n,
        shares: [{ userId: "bob", owedMinor: 100n }],
      },
    ]),
  );
  expectInvariant("INVALID_SETTLEMENT_PARTIES", () =>
    deriveMemberBalances(
      ["alice"],
      [],
      [{ senderId: "alice", receiverId: "alice", amountMinor: 1n }],
    ),
  );
});

test("only confirmed settlement inputs reduce debtor and creditor balances", () => {
  const balances = deriveMemberBalances(
    ["alice", "bob"],
    [
      {
        payerId: "alice",
        totalMinor: 100n,
        shares: [
          { userId: "alice", owedMinor: 50n },
          { userId: "bob", owedMinor: 50n },
        ],
      },
    ],
    [{ senderId: "bob", receiverId: "alice", amountMinor: 50n }],
  );
  assert.deepEqual(
    balances.map((balance) => balance.netMinor),
    [0n, 0n],
  );
});

test("A/B/C example produces deterministic exact settlement suggestions", () => {
  const balances = deriveMemberBalances(["a", "b", "c"], [
    { payerId: "a", totalMinor: 90_000n, shares: [
      { userId: "a", owedMinor: 30_000n }, { userId: "b", owedMinor: 30_000n }, { userId: "c", owedMinor: 30_000n },
    ] },
    { payerId: "b", totalMinor: 30_000n, shares: [
      { userId: "a", owedMinor: 10_000n }, { userId: "b", owedMinor: 10_000n }, { userId: "c", owedMinor: 10_000n },
    ] },
  ]);
  assert.deepEqual(balances.map(({ userId, netMinor }) => ({ userId, netMinor })), [
    { userId: "a", netMinor: 50_000n },
    { userId: "b", netMinor: -10_000n },
    { userId: "c", netMinor: -40_000n },
  ]);
  assert.deepEqual(simplifyBalances(balances), [
    { senderId: "b", receiverId: "a", amountMinor: 10_000n },
    { senderId: "c", receiverId: "a", amountMinor: 40_000n },
  ]);
});

test("partial settlements and later expenses preserve the verified sign convention", () => {
  const first = deriveMemberBalances(["a", "b"], [
    { payerId: "a", totalMinor: 10_000n, shares: [
      { userId: "a", owedMinor: 5_000n }, { userId: "b", owedMinor: 5_000n },
    ] },
  ], [{ senderId: "b", receiverId: "a", amountMinor: 2_000n }]);
  assert.deepEqual(first.map((balance) => balance.netMinor), [3_000n, -3_000n]);
  const withNewExpense = deriveMemberBalances(["a", "b"], [
    { payerId: "a", totalMinor: 10_000n, shares: [
      { userId: "a", owedMinor: 5_000n }, { userId: "b", owedMinor: 5_000n },
    ] },
    { payerId: "b", totalMinor: 2_000n, shares: [
      { userId: "a", owedMinor: 1_000n }, { userId: "b", owedMinor: 1_000n },
    ] },
  ], [{ senderId: "b", receiverId: "a", amountMinor: 5_000n }]);
  assert.deepEqual(withNewExpense.map((balance) => balance.netMinor), [-1_000n, 1_000n]);
  assert.deepEqual(simplifyBalances(withNewExpense), [
    { senderId: "a", receiverId: "b", amountMinor: 1_000n },
  ]);
});

test("currency corruption is rejected rather than aggregated", () => {
  expectInvariant("EXPENSE_CURRENCY_MISMATCH", () =>
    deriveMemberBalances(["a"], [{ payerId: "a", totalMinor: 1n, currency: "USD", shares: [{ userId: "a", owedMinor: 1n }] }], [], "INR"),
  );
  expectInvariant("SETTLEMENT_CURRENCY_MISMATCH", () =>
    deriveMemberBalances(["a", "b"], [], [{ senderId: "a", receiverId: "b", amountMinor: 1n, currency: "USD" }], "INR"),
  );
});

test("generated zero-sum ledgers simplify exactly and independently of input order", () => {
  let seed = 0x5e771e;
  const next = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed;
  };
  for (let run = 0; run < 300; run += 1) {
    const count = 2 + (next() % 18);
    const balances = Array.from({ length: count - 1 }, (_, index) => ({
      userId: `member_${index.toString().padStart(2, "0")}`,
      netMinor: BigInt((next() % 2_000_001) - 1_000_000),
    }));
    balances.push({
      userId: `member_${(count - 1).toString().padStart(2, "0")}`,
      netMinor: -balances.reduce((sum, balance) => sum + balance.netMinor, 0n),
    });
    const forward = simplifyBalances(balances);
    const reversed = simplifyBalances([...balances].reverse());
    assert.deepEqual(forward, reversed);
    assert.ok(forward.every((transfer) => transfer.amountMinor > 0n));
    const debt = balances.filter((balance) => balance.netMinor < 0n)
      .reduce((sum, balance) => sum - balance.netMinor, 0n);
    assert.equal(forward.reduce((sum, transfer) => sum + transfer.amountMinor, 0n), debt);
  }
});

test("expense and share input order cannot change member accounting", () => {
  const expenses = [
    { payerId: "a", totalMinor: 101n, shares: [
      { userId: "a", owedMinor: 51n }, { userId: "b", owedMinor: 50n },
    ] },
    { payerId: "b", totalMinor: 17n, shares: [
      { userId: "a", owedMinor: 8n }, { userId: "b", owedMinor: 9n },
    ] },
  ];
  const original = deriveMemberBalances(["a", "b"], expenses);
  const reordered = deriveMemberBalances(["a", "b"],
    [...expenses].reverse().map((expense) => ({
      ...expense,
      shares: [...expense.shares].reverse(),
    })),
  );
  assert.deepEqual(reordered, original);
  assert.deepEqual(simplifyBalances(reordered), simplifyBalances(original));
});

test("zero balances produce no settlement recommendations", () => {
  assert.deepEqual(simplifyBalances([
    { userId: "a", netMinor: 0n }, { userId: "b", netMinor: 0n },
  ]), []);
  expectInvariant("BALANCES_NOT_ZERO_SUM", () =>
    simplifyBalances([{ userId: "a", netMinor: 1n }]),
  );
});

test("one-member and maximum validated expense amounts remain exact", () => {
  const maximum = Number.MAX_SAFE_INTEGER;
  const shares = calculateAllocations(maximum, "EQUAL", [
    { userId: "c" }, { userId: "a" }, { userId: "b" },
  ]);
  assert.equal(
    shares.reduce((sum, share) => sum + BigInt(share.owedMinor), 0n),
    BigInt(maximum),
  );
  const oneMember = deriveMemberBalances(["a"], [{
    payerId: "a",
    totalMinor: BigInt(maximum),
    shares: [{ userId: "a", owedMinor: BigInt(maximum) }],
  }]);
  assert.equal(oneMember[0]!.netMinor, 0n);
  assert.deepEqual(simplifyBalances(oneMember), []);
});
