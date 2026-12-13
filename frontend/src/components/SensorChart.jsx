import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ReferenceLine, ResponsiveContainer } from "recharts";

export default function SensorChart({ title, data, dataKey, unit, color, warning, critical }) {
  return (
    <div className="card">
      <h3>{title} <small>({unit})</small></h3>
      <ResponsiveContainer width="100%" height={200}>
        <LineChart data={data} margin={{ top: 5, right: 10, left: -10, bottom: 0 }}>
          <CartesianGrid stroke="#263043" strokeDasharray="3 3" />
          <XAxis dataKey="time" stroke="#8b97ad" fontSize={11} minTickGap={40} />
          <YAxis stroke="#8b97ad" fontSize={11}
            domain={[0, (max) => Math.ceil(Math.max(max, critical ? critical * 1.1 : 0, 1))]} />
          <Tooltip contentStyle={{ background: "#141b2a", border: "1px solid #263043" }} />
          {warning && <ReferenceLine y={warning} stroke="#f5b942" strokeDasharray="4 4" />}
          {critical && <ReferenceLine y={critical} stroke="#ef5350" strokeDasharray="4 4" />}
          <Line type="monotone" dataKey={dataKey} stroke={color} dot={false} strokeWidth={2} isAnimationActive={false} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
