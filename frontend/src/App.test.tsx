import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { App } from "./App";

describe("App", () => {
  it("renders KronoHarita atlas heading via lazy route", async () => {
    render(<App />);
    expect(
      await screen.findByRole("heading", { name: /KronoHarita/i }),
    ).toBeInTheDocument();
  });
});
