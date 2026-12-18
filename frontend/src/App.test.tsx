import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { App } from "./App";

describe("App", () => {
  it("renders KronoHarita title", () => {
    render(<App />);
    expect(screen.getByRole("heading", { name: "KronoHarita" })).toBeInTheDocument();
  });
});
