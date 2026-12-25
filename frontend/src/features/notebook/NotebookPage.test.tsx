import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import { notebookApi } from "../../lib/api";
import type { NotebookItemResponse } from "../../types/api";
import { NotebookPage } from "./NotebookPage";

const INITIAL_ITEM: NotebookItemResponse = {
  id: "note-1",
  user_id: "user-1",
  target_type: "state",
  target_id: "st-osmanli",
  target_year: 1453,
  title: "Osmanlı İmparatorluğu (1453)",
  note_md: "**Fetih** sonrası başkent taşındı.<script>alert('xss')</script>",
  created_at: "2026-12-25T10:00:00Z",
  updated_at: "2026-12-25T10:00:00Z",
};

function renderNotebook() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={["/defter"]}>
        <Routes>
          <Route path="/defter" element={<NotebookPage />} />
          <Route path="/" element={<div data-testid="atlas-route">Atlas</div>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("NotebookPage — Çalışma Defteri CRUD, Filtreleme ve DOMPurify", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("lists notes, sanitizes markdown, and filters by target_type", async () => {
    const listSpy = vi
      .spyOn(notebookApi, "listItems")
      .mockResolvedValue({ items: [INITIAL_ITEM], total: 1 });

    const user = userEvent.setup();
    renderNotebook();

    expect(await screen.findByText("Osmanlı İmparatorluğu (1453)")).toBeInTheDocument();
    expect(document.querySelector("script")).toBeNull();

    await user.click(screen.getByRole("tab", { name: "Olaylar" }));

    await waitFor(() => {
      expect(listSpy).toHaveBeenCalledWith("event", expect.any(AbortSignal));
    });
  });

  it("creates, updates, and deletes notebook items", async () => {
    vi.spyOn(notebookApi, "listItems").mockResolvedValue({ items: [INITIAL_ITEM], total: 1 });
    const createSpy = vi.spyOn(notebookApi, "createItem").mockResolvedValue({
      ...INITIAL_ITEM,
      id: "note-2",
      target_type: "year",
      target_id: null,
      title: "1526 Mohaç Notu",
      target_year: 1526,
      note_md: "Sefer notları",
    });
    const updateSpy = vi.spyOn(notebookApi, "updateItem").mockResolvedValue({
      ...INITIAL_ITEM,
      title: "Osmanlı Güncel Not",
    });
    const deleteSpy = vi.spyOn(notebookApi, "deleteItem").mockResolvedValue(undefined);

    const user = userEvent.setup();
    renderNotebook();

    expect(await screen.findByText("Osmanlı İmparatorluğu (1453)")).toBeInTheDocument();

    // Create
    await user.click(screen.getByRole("button", { name: /Yeni Yıl Notu Ekle/i }));
    await user.type(screen.getByPlaceholderText(/1453 İstanbul/i), "1526 Mohaç Notu");
    await user.click(screen.getByRole("button", { name: /Deftere Kaydet/i }));

    await waitFor(() => {
      expect(createSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          target_type: "year",
          title: "1526 Mohaç Notu",
        }),
      );
    });

    // Update
    await user.click(screen.getByRole("button", { name: /notunu düzenle/i }));
    const titleInput = screen.getByDisplayValue("Osmanlı İmparatorluğu (1453)");
    await user.clear(titleInput);
    await user.type(titleInput, "Osmanlı Güncel Not");
    await user.click(screen.getByRole("button", { name: /Güncelle/i }));

    await waitFor(() => {
      expect(updateSpy).toHaveBeenCalledWith(
        "note-1",
        expect.objectContaining({ title: "Osmanlı Güncel Not" }),
      );
    });

    // Delete
    await user.click(screen.getByRole("button", { name: /notunu sil/i }));
    await waitFor(() => {
      expect(deleteSpy).toHaveBeenCalledWith("note-1");
    });
  });

  it("navigates back to atlas when clicking Haritada Gör", async () => {
    vi.spyOn(notebookApi, "listItems").mockResolvedValue({ items: [INITIAL_ITEM], total: 1 });

    const user = userEvent.setup();
    renderNotebook();

    await user.click(await screen.findByRole("button", { name: /Haritada Gör/i }));
    expect(await screen.findByTestId("atlas-route")).toBeInTheDocument();
  });
});
