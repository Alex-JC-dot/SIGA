// Barra horizontal proporcional para desgloses (cobros por medio, ventas, etc.).

export function BarraHorizontal({
  etiqueta,
  valor,
  maximo,
  textoValor,
  tono = "azul",
}: {
  etiqueta: string;
  valor: number;
  maximo: number;
  textoValor: string;
  tono?: "azul" | "dorado" | "verde" | "rojo";
}) {
  const pct = maximo > 0 ? Math.min(100, Math.max(0, (valor / maximo) * 100)) : 0;
  const claseRelleno = tono === "azul" ? "barra-h-relleno" : `barra-h-relleno ${tono}`;

  return (
    <div className="barra-h-fila">
      <span>{etiqueta}</span>
      <div className="barra-h-pista">
        <div className={claseRelleno} style={{ width: `${pct}%` }} />
      </div>
      <span style={{ textAlign: "right", fontWeight: 600 }}>{textoValor}</span>
    </div>
  );
}
