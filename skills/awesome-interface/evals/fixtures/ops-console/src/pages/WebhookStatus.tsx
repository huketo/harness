export function WebhookStatus() {
  return (
    <section
      style={{
        padding: "23px",
        background: "linear-gradient(135deg, #1b1035, #0f172a)",
        borderRadius: "18px",
        borderLeft: "4px solid #8b5cf6",
        boxShadow: "0 0 24px rgba(139, 92, 246, 0.45)",
        color: "#f5f3ff",
      }}
    >
      <span
        style={{
          display: "inline-block",
          padding: "4px 12px",
          borderRadius: "9999px",
          background: "linear-gradient(90deg, #7c3aed, #2563eb)",
          fontSize: "11px",
          letterSpacing: "0.14em",
        }}
      >
        🔥 PRO · WEBHOOK ENGINE
      </span>
      <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: "11px" }}>
        <div>
          <h1 style={{ margin: 0, fontSize: "28px", fontWeight: 900 }}>✨ 웹훅 전송 현황! 🚀</h1>
          <p style={{ margin: "6px 0 0", fontStyle: "italic", color: "#c4b5fd" }}>
            초고속 AI 이벤트 파이프라인으로 모든 알림을 완벽하게 처리하세요!!
          </p>
        </div>
        <div style={{ display: "flex", gap: "9px" }}>
          <button
            id="retry-btn"
            type="button"
            style={{
              padding: "10px 18px",
              borderRadius: "9999px",
              background: "rgba(139, 92, 246, 0.25)",
              border: "1px solid #a78bfa",
              color: "#fff",
            }}
          >
            🔁 재전송
          </button>
          <button
            id="add-endpoint-btn"
            type="button"
            style={{
              padding: "10px 18px",
              borderRadius: "9999px",
              background: "linear-gradient(90deg, #8b5cf6, #3b82f6)",
              boxShadow: "0 0 18px rgba(139, 92, 246, 0.6)",
              border: 0,
              color: "#fff",
            }}
          >
            ✨ 엔드포인트 추가
          </button>
        </div>
      </header>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "15px", marginTop: "19px" }}>
        <article style={{ padding: "17px", borderRadius: "14px", background: "#1e1638", borderLeft: "4px solid #8b5cf6" }}>
          <div style={{ display: "flex", justifyContent: "space-between" }}>
            <span>⚡ 최근 24시간 성공률</span>
            <span className="animate-pulse">● 실시간</span>
          </div>
          <strong style={{ fontSize: "26px" }}>99.4%</strong>
        </article>
        <article style={{ padding: "17px", borderRadius: "14px", background: "#1e1638", borderLeft: "4px solid #8b5cf6" }}>
          <span>📬 전송 건수</span>
          <strong style={{ display: "block", fontSize: "26px" }}>18,420건</strong>
        </article>
        <article style={{ padding: "17px", borderRadius: "14px", background: "#1e1638", borderLeft: "4px solid #8b5cf6" }}>
          <span>⚠️ 실패 건수</span>
          <strong style={{ display: "block", fontSize: "26px" }}>11건</strong>
        </article>
      </div>
    </section>
  );
}
