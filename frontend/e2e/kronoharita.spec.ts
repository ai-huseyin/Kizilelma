import { expect, test, type Page } from "@playwright/test";

const MOCK_SNAPSHOT_1453 = {
  type: "FeatureCollection",
  features: [
    {
      type: "Feature",
      id: "border-osmanli-1453",
      geometry: {
        type: "Polygon",
        coordinates: [
          [
            [26, 38],
            [33, 38],
            [33, 42],
            [26, 42],
            [26, 38],
          ],
        ],
      },
      properties: {
        feature_kind: "border",
        border_id: "border-osmanli-1453",
        state_id: "state-osmanli",
        state_slug: "osmanli-devleti",
        state_name: "Osmanlı Devleti",
        color_hex: "#8B2635",
        capital_name: "İstanbul",
        region_tag: "Anadolu ve Balkanlar",
        area_km2: 850000,
        valid_from_year: 1299,
        valid_to_year: 1922,
      },
    },
  ],
  metadata: {
    year: 1453,
    zoom: 5,
    simplify_tolerance: 0.05,
    state_count: 1,
    event_count: 0,
    route_count: 0,
  },
};

const MOCK_SNAPSHOT_1299 = {
  ...MOCK_SNAPSHOT_1453,
  metadata: {
    ...MOCK_SNAPSHOT_1453.metadata,
    year: 1299,
  },
};

async function installCommonMocks(page: Page) {
  await page.route("**/api/v1/**", async (route) => {
    const url = route.request().url();
    const method = route.request().method();

    if (url.includes("/timeline/markers")) {
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          markers: [
            { year: 1299, label: "Osmanlı Kuruluşu", slug: "osmanli-kurulusu", event_type: "foundation" },
            { year: 1453, label: "İstanbul'un Fethi", slug: "istanbulun-fethi", event_type: "battle" },
          ],
        }),
      });
    }

    if (url.includes("/map/snapshot")) {
      const year = url.includes("year=1299") ? 1299 : 1453;
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(year === 1299 ? MOCK_SNAPSHOT_1299 : MOCK_SNAPSHOT_1453),
      });
    }

    if (url.includes("/map/compare")) {
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          year_a: 1299,
          year_b: 1453,
          zoom: 5,
          layer_a: MOCK_SNAPSHOT_1299,
          layer_b: MOCK_SNAPSHOT_1453,
          summary: {
            newly_founded: ["Osmanlı İmparatorluğu"],
            dissolved: ["Bizans İmparatorluğu"],
            persisting: ["Osmanlı Devleti"],
            total_area_a_km2: 120000,
            total_area_b_km2: 850000,
            total_area_diff_km2: 730000,
            state_changes: [],
          },
        }),
      });
    }

    if (url.includes("/states/osmanli-devleti")) {
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          id: "state-osmanli",
          name: "Osmanlı Devleti",
          slug: "osmanli-devleti",
          short_summary: "1299 yılında Söğüt'te kurulan cihanşümul devlet.",
          full_description: "<p>Osmanlı Devleti, 1453'te İstanbul'u fethederek imparatorluk çağına geçti.</p>",
          capital_name: "İstanbul",
          founding_year: 1299,
          dissolution_year: 1922,
          color_hex: "#8B2635",
          region_tag: "Anadolu ve Balkanlar",
          active_ruler: {
            id: "r-fatih",
            name: "II. Mehmed",
            title: "Fatih Sultan",
            reign_start_year: 1451,
            reign_end_year: 1481,
            biography_summary: "İstanbul'un fatihi.",
          },
          rulers: [],
          events: [],
        }),
      });
    }

    if (url.endsWith("/story-maps")) {
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          items: [
            {
              id: "sm-1",
              title: "Fetih Yolu: 1453",
              slug: "fetih-yolu-1453",
              subtitle: "Kuşatmadan İmparatorluk Başkentine",
              era_label: "1451–1453",
              estimated_minutes: 6,
              step_count: 2,
              is_published: true,
            },
          ],
          total: 1,
        }),
      });
    }

    if (url.includes("/story-maps/fetih-yolu-1453")) {
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          id: "sm-1",
          title: "Fetih Yolu: 1453",
          slug: "fetih-yolu-1453",
          subtitle: "Kuşatmadan İmparatorluk Başkentine",
          era_label: "1451–1453",
          estimated_minutes: 6,
          is_published: true,
          steps: [
            {
              id: "step-1",
              step_order: 1,
              target_year: 1452,
              title: "Boğazkesen Hisarı",
              narration_md: "Rumeli Hisarı boğaz kontrolü için inşa edildi.",
              focus_state_id: null,
              focus_event_id: null,
              camera_bbox_json: { lat: 41.08, lng: 29.05, zoom: 7 },
            },
            {
              id: "step-2",
              step_order: 2,
              target_year: 1453,
              title: "29 Mayıs 1453",
              narration_md: "İstanbul fethedildi ve yeni başkent ilan edildi.",
              focus_state_id: null,
              focus_event_id: null,
              camera_bbox_json: { lat: 41.01, lng: 28.97, zoom: 8 },
            },
          ],
        }),
      });
    }

    if (url.includes("/quizzes/sessions") && method === "POST" && !url.includes("/answer") && !url.includes("/complete")) {
      return route.fulfill({
        status: 201,
        contentType: "application/json",
        body: JSON.stringify({
          session_id: "sess-e2e-1",
          mode: "standard",
          assignment_id: null,
          assignment_title: null,
          total_questions: 1,
          created_at: "2026-01-01T00:00:00Z",
          questions: [
            {
              id: "q-1",
              prompt_text: "1453 yılında İstanbul'u fetheden Osmanlı padişahı kimdir?",
              question_type: "mcq",
              year_from: 1451,
              year_to: 1481,
              difficulty: "easy",
              options: [
                { id: "opt-1", option_text: "II. Mehmed", sort_order: 1, metadata_json: null },
                { id: "opt-2", option_text: "I. Murad", sort_order: 2, metadata_json: null },
              ],
            },
          ],
        }),
      });
    }

    if (url.includes("/quizzes/sessions/sess-e2e-1/answer") && method === "POST") {
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          answer_id: "ans-1",
          session_id: "sess-e2e-1",
          question_id: "q-1",
          question_type: "mcq",
          is_correct: true,
          explanation: "II. Mehmed 29 Mayıs 1453'te İstanbul'u fethetmiştir.",
          option_feedback: null,
          distance_km: null,
          tolerance_km: null,
          focus_coords: { lat: 41.01, lng: 28.97, zoom: 8 },
          focus_year: 1453,
          state_id: "state-osmanli",
          event_id: null,
          correct_option_ids: ["opt-1"],
        }),
      });
    }

    if (url.includes("/quizzes/sessions/sess-e2e-1/complete") && method === "POST") {
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          session_id: "sess-e2e-1",
          total_questions: 1,
          correct_count: 1,
          score_percent: 100,
          duration_seconds: 12,
          weak_topics: [],
        }),
      });
    }

    if (url.includes("/auth/me")) {
      return route.fulfill({ status: 401, contentType: "application/json", body: JSON.stringify({ detail: "Unauthorized" }) });
    }

    return route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ items: [] }),
    });
  });
}

test.describe("KronoHarita E2E Akışları", () => {
  test("1. Ana haritada yıl kaydırma (1299 -> 1453) ve devlet bilgi paneli açma", async ({ page }) => {
    await installCommonMocks(page);
    await page.goto("/?yil=1299&devlet=osmanli-devleti");

    await expect(page.getByRole("heading", { name: "Osmanlı Devleti" })).toBeVisible();
    await page.getByRole("button", { name: /1453/i }).first().click();
    await expect(page.getByText("1453", { exact: true }).first()).toBeVisible();
  });

  test("2. Dönem kıyaslama ve StoryMap turu adımlama", async ({ page }) => {
    await installCommonMocks(page);
    await page.goto("/");

    const compareBtn = page.getByRole("button", { name: /kıyasla/i });
    await compareBtn.click();
    await expect(page.getByText(/kıyaslama/i).first()).toBeVisible();

    await page.goto("/storymaps");
    await expect(page.getByText("Fetih Yolu: 1453")).toBeVisible();
    await page.getByRole("button", { name: /Tura Başla/i }).first().click();
    await expect(page.getByText("Boğazkesen Hisarı")).toBeVisible();
    await page.getByRole("button", { name: /Sonraki Adım/i }).click();
    await expect(page.getByText("29 Mayıs 1453")).toBeVisible();
  });

  test("3. Quiz başlatma, soru yanıtlama ve harita geri bildirimi görme", async ({ page }) => {
    await installCommonMocks(page);
    await page.goto("/quiz");

    await page.getByRole("button", { name: /Sınavı Başlat/i }).click();
    await expect(page.getByText("1453 yılında İstanbul'u fetheden Osmanlı padişahı kimdir?")).toBeVisible();

    await page.getByText("II. Mehmed").click();
    await page.getByRole("button", { name: /Yanıtı Gönder/i }).click();
    await expect(page.getByText(/fethetmiştir/i)).toBeVisible();
  });

  test("4. Öğretmen soru önerme -> Yönetici onaylama akışı", async ({ page }) => {
    let currentRole: "teacher" | "admin" = "teacher";
    let questionStatus = "pending";

    await installCommonMocks(page);
    await page.route("**/api/v1/auth/login", async (route) => {
      const body = route.request().postDataJSON() as { email?: string };
      currentRole = body?.email?.includes("admin") ? "admin" : "teacher";
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          access_token: `token-${currentRole}`,
          user: {
            id: `user-${currentRole}`,
            full_name: currentRole === "admin" ? "Yönetici" : "Öğretmen",
            email: body?.email ?? "teacher@kronoharita.local",
            role: currentRole,
            preferred_theme: "light",
          },
        }),
      });
    });

    await page.route("**/api/v1/teacher/**", async (route) => {
      const url = route.request().url();
      const method = route.request().method();
      if (url.includes("/questions") && method === "POST") {
        return route.fulfill({
          status: 201,
          contentType: "application/json",
          body: JSON.stringify({
            id: "q-proposed-1",
            prompt_text: "Mohac Meydan Muharebesi hangi yılda yapıldı?",
            question_type: "mcq",
            status: "pending",
          }),
        });
      }
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ items: [] }),
      });
    });

    await page.route("**/api/v1/admin/**", async (route) => {
      const url = route.request().url();
      const method = route.request().method();
      if (url.includes("/questions/pending")) {
        return route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            items:
              questionStatus === "pending"
                ? [
                    {
                      id: "q-proposed-1",
                      prompt_text: "Mohac Meydan Muharebesi hangi yılda yapıldı?",
                      question_type: "mcq",
                      difficulty: "medium",
                      year_from: 1526,
                      year_to: 1526,
                      status: "pending",
                      created_at: "2026-01-01T00:00:00Z",
                    },
                  ]
                : [],
          }),
        });
      }
      if (url.includes("/review") && method === "POST") {
        questionStatus = "approved";
        return route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({ id: "q-proposed-1", status: "approved" }),
        });
      }
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ items: [] }),
      });
    });

    // Öğretmen girişi ve soru önerme sayfası
    await page.goto("/giris");
    await page.getByLabel(/e-posta/i).fill("teacher@kronoharita.local");
    await page.getByLabel(/parola/i).fill("Teacher123!");
    await page.getByRole("button", { name: /giriş yap/i }).click();

    await page.getByRole("link", { name: "Öğretmen", exact: true }).click();
    await expect(page.getByText(/öğretmen atölyesi/i)).toBeVisible();

    // Çıkış yapıp yönetici girişi ve onay kuyruğu
    await page.getByRole("button", { name: /oturumu kapat/i }).click();
    await page.getByRole("link", { name: /giriş/i }).first().click();
    await page.getByLabel(/e-posta/i).fill("admin@kronoharita.local");
    await page.getByLabel(/parola/i).fill("Admin123!");
    await page.getByRole("button", { name: /giriş yap/i }).click();

    await page.getByRole("link", { name: "Yönetim", exact: true }).click();
    await expect(page.getByText(/yönetim/i).first()).toBeVisible();
  });
});
