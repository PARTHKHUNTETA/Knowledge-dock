import ExcelJS from "exceljs";

/** Extract cell text from every sheet of a .xlsx workbook. */
export async function extractXlsx(filePath) {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.readFile(filePath);

  const lines = [];
  workbook.eachSheet((sheet) => {
    sheet.eachRow((row) => {
      const cells = row.values.filter((v) => v != null).map(String);
      if (cells.length) lines.push(cells.join(" "));
    });
  });
  return lines.join("\n");
}
