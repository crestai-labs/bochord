import { afterEach, expect, it } from "vitest";
import { APIError } from "@/api";
import { languageStore } from "@/i18n";
import { errorMessage } from "./errors";

afterEach(() => localStorage.removeItem("bochord:language"));

it("shows the message of the server in English", () => {
  const e = new APIError(
    400,
    "bot_name_invalid",
    "Use letters, numbers, and hyphens for the bot's name.",
  );
  expect(errorMessage(e)).toBe("Use letters, numbers, and hyphens for the bot's name.");
  expect(errorMessage(new Error(""), "Fallback")).toBe("Fallback");
  expect(errorMessage("x")).toBe("Something went wrong.");
});

it("tells an error by its code in another language", () => {
  languageStore.write("ja");
  expect(
    errorMessage(
      new APIError(400, "bot_address_suffix", "Addresses must end in .bot."),
    ),
  ).toBe("アドレスは .bot で終わる必要があります。");
  // A generic code with a message for developers takes the words of its code.
  expect(errorMessage(new APIError(403, "forbidden", "owner role required"))).toBe(
    "この操作を行う権限がありません。",
  );
  // A generic code with a message for people keeps the message.
  expect(
    errorMessage(new APIError(400, "bad_request", "Something only English says.")),
  ).toBe("Something only English says.");
  // An unknown code keeps the message.
  expect(errorMessage(new APIError(422, "edit_failed", "the HTML is not valid"))).toBe(
    "the HTML is not valid",
  );
});

it("picks the message of a reason, and fills in the values of the details", () => {
  languageStore.write("zh");
  expect(
    errorMessage(
      new APIError(403, "personal_project", "My project can't be deleted.", {
        reason: "no_delete",
      }),
    ),
  ).toBe("“我的项目”不能删除。");
  expect(
    errorMessage(new APIError(403, "personal_project", "x", { reason: "new" })),
  ).toBe("“我的项目”不允许此操作。");
  expect(
    errorMessage(
      new APIError(
        409,
        "address_taken",
        "Someone already uses a@x.bot. Try a different address.",
        {
          address: "a@x.bot",
        },
      ),
    ),
  ).toBe("a@x.bot 已被使用。请换一个地址。");
  // Without the value, the message of the server says it.
  expect(
    errorMessage(
      new APIError(
        409,
        "address_taken",
        "Someone already uses a@x.bot. Try a different address.",
      ),
    ),
  ).toBe("Someone already uses a@x.bot. Try a different address.");
});
