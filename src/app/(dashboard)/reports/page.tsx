"use client";
import { useState } from "react";
import { useData } from "@/components/ui";
import { money } from "@/components/api";
import type { Sales } from "@/lib/models";
function day(offset = 0) {
  const date = new Date();
  date.setDate(date.getDate() - offset);
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
}
export default function Page() {
  const [from, start] = useState(day()),
    [to, end] = useState(day());
  const range = "?from=" + from + "&to=" + to,
    valid = from && to && from <= to;
  const [data] = useData<Sales>(valid ? "reports/sales" + range : "");
  return (
    <>
      <header>
        <h1>Laporan</h1>
        {valid && (
          <a className="primary" download href={"/api/reports/export" + range}>
            Unduh CSV
          </a>
        )}
      </header>
      <section className="panel">
        <div className="tabs">
          {[1, 7, 30].map((n) => (
            <button
              key={n}
              aria-pressed={from === day(n - 1) && to === day()}
              onClick={() => {
                start(day(n - 1));
                end(day());
              }}
            >
              {n === 1 ? "Hari Ini" : n + " Hari"}
            </button>
          ))}
        </div>
        <div className="fields">
          <label>
            Dari
            <input
              type="date"
              value={from}
              onChange={(e) => start(e.target.value)}
            />
          </label>
          <label>
            Sampai
            <input
              type="date"
              value={to}
              onChange={(e) => end(e.target.value)}
            />
          </label>
        </div>
        {!valid && <p role="alert">Periksa rentang tanggal.</p>}
      </section>
      {data && valid && (
        <section className="panel">
          <header>
            <h2>{data.count} transaksi</h2>
            <code>{money(data.total)}</code>
          </header>
          <div className="overflow-auto">
            <table>
              <thead>
                <tr>
                  <th>Paket</th>
                  <th>Terjual</th>
                  <th>Pendapatan</th>
                </tr>
              </thead>
              <tbody>
                {data.packages.map((p, i) => (
                  <tr key={i}>
                    <td>{p.name}</td>
                    <td>{p.count}</td>
                    <td>
                      <code>{money(p.total)}</code>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </>
  );
}
