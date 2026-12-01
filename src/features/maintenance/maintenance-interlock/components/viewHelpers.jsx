import React from "react";
export const time = (value) => (value ? new Date(value).toLocaleString() : "—");
export const stateStyle = (value) =>
  String(value || "")
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, "-");
export function Stamp({ value }) {
  return (
    <span className={"mil-stamp mil-" + stateStyle(value)}>
      {String(value || "UNVERIFIED").replaceAll("_", " ")}
    </span>
  );
}
export function Empty({ children }) {
  return <div className="mil-empty">{children}</div>;
}
