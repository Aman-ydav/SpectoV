/**
 * Example sentences for the empty bar, picked by what the signed-in role may actually do (permission strings from /auth/me).
 * A viewer only ever sees read-only examples: suggesting something they would be refused would be a bad first impression.
 */
export function examplesFor(can) {
    const list = [
        { text: "Find why Priya's payment failed", needs: null },
        { text: "Show failed payments over ₹5,000", needs: null },
        { text: "Find customer Arjun", needs: null },
    ];
    if (can("reports:create")) list.push({ text: "Prepare last month's report", needs: "reports:create" });
    if (can("payments:refund")) {
        list.push({ text: "Refund Karan's ₹9,200 payment and Neha's ₹1,850 one", needs: "payments:refund" });
        list.push({ text: "Refund Arjun's payment", needs: "payments:refund" });
    }
    if (can("payments:retry")) list.push({ text: "Retry the failed payments from today", needs: "payments:retry" });
    if (can("payments:note")) list.push({ text: "Add a note to Priya's payment: customer will call back", needs: "payments:note" });
    return list.map((e) => e.text);
}
