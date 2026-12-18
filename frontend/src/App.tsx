export function App() {
  return (
    <main
      style={{
        minHeight: "100vh",
        backgroundColor: "#F6F2E9",
        color: "#1C1917",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        padding: "2rem",
        fontFamily: "system-ui, -apple-system, sans-serif",
      }}
    >
      <section
        style={{
          maxWidth: "40rem",
          width: "100%",
          backgroundColor: "#FBF9F4",
          border: "1px solid rgba(28, 25, 23, 0.12)",
          padding: "2rem",
        }}
      >
        <p
          style={{
            margin: 0,
            fontSize: "0.75rem",
            letterSpacing: "0.08em",
            textTransform: "uppercase",
            color: "#8B2635",
            fontWeight: 600,
          }}
        >
          Arşiv Kartografyası
        </p>
        <h1 style={{ marginTop: "0.5rem", marginBottom: "0.75rem", fontSize: "2rem" }}>
          KronoHarita
        </h1>
        <p style={{ margin: 0, color: "#57534E", lineHeight: 1.6 }}>
          İnteraktif Zaman Çizelgeli Tarih Atlası ve Dinamik Değerlendirme Sistemi iskeleti hazır.
        </p>
      </section>
    </main>
  );
}

export default App;
