import { Children, Fragment, cloneElement, isValidElement } from "react";
import type { ReactNode } from "react";

import Ruby from "./Ruby";

const OPAQUE_ELEMENTS = new Set([
  "ruby",
  "rt",
  "rp",
  "svg",
  "math",
  "foreignObject",
]);

function mapChild(child: ReactNode): ReactNode {
  if (typeof child === "string" || typeof child === "number") {
    return <Ruby text={String(child)} />;
  }
  if (
    !isValidElement<{
      children?: ReactNode;
      "aria-hidden"?: boolean | "true" | "false";
    }>(child)
  ) {
    return child;
  }
  if (typeof child.type !== "string" && child.type !== Fragment) {
    return child;
  }
  if (
    OPAQUE_ELEMENTS.has(String(child.type)) ||
    child.props["aria-hidden"] === true ||
    child.props["aria-hidden"] === "true"
  ) {
    return child;
  }
  const children = child.props.children;
  if (children === undefined) return child;
  return cloneElement(child, {
    children: <>{Children.map(children, mapChild)}</>,
  });
}

/**
 * 文字列の子にルビを組む。HTML要素とフラグメントの中をたどり、独自コンポーネント、
 * 既存のruby・rt・rp、SVG、MathML、支援技術から隠した部分木には入らない。
 */
export default function RubyText({ children }: { children: ReactNode }) {
  return <>{Children.map(children, mapChild)}</>;
}
