import { describe, expect, it } from "vitest";
import { fitTools } from "@/features/rich-text-editor/utils/fit-tools";

describe("Formatting toolbar layout", () => {
  const groups = [["undo", "redo"], ["bold", "italic", "underline"], ["link"]];
  const layout = (width: number) => fitTools(groups, width, 36, 12);

  it("leaves room for More and Collapse on the smallest screens", () => {
    expect(layout(72)).toEqual({ visible: [], overflow: groups.flat() });
  });

  it("moves only the tools that do not fit into More", () => {
    expect(layout(240)).toEqual({
      visible: [
        ["undo", "redo"],
        ["bold", "italic"],
      ],
      overflow: ["underline", "link"],
    });
  });

  it("reclaims the More button when all tools and separators fit", () => {
    expect(layout(287.9).overflow).toEqual(["link"]);
    expect(layout(288)).toEqual({ visible: groups, overflow: [] });
    expect(layout(1600)).toEqual(layout(288));
  });

  it("moves a wider control into More as one unit", () => {
    const controls = [["bold"], ["palette"]];
    const fit = (width: number) =>
      fitTools(controls, width, 36, 12, (tool) => (tool === "palette" ? 6 : 1));
    expect(fit(311)).toEqual({ visible: [["bold"]], overflow: ["palette"] });
    expect(fit(312)).toEqual({ visible: controls, overflow: [] });
  });

  it("keeps tool order stable as the bar widens", () => {
    const controls = [["bold"], ["palette"], ["insert"]];
    const fit = (width: number) =>
      fitTools(controls, width, 36, 12, (tool) =>
        tool === "palette" ? 6 : tool === "insert" ? 3.5 : 1
      );
    expect(fit(300).overflow).toEqual(["palette", "insert"]);
    expect(fit(360).overflow).toEqual(["insert"]);
    expect(fit(450).overflow).toEqual([]);
  });
});
