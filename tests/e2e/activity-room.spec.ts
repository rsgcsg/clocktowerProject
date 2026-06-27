import { expect, test } from "@playwright/test";

test("storyteller creates a room, players join, and private state stays private", async ({ browser, baseURL }) => {
  const storytellerContext = await browser.newContext();
  const playerContexts = [];
  const storyteller = await storytellerContext.newPage();
  await storyteller.goto(`${baseURL}/?debug_user=st&debug_name=Storyteller&debug_tools=1`);

  await expect(storyteller.getByRole("heading", { name: "开房间" })).toBeVisible();
  await storyteller.getByRole("button", { name: "创建" }).click();

  const roomCodeLocator = storyteller.locator(".room-code-block strong");
  await expect(roomCodeLocator).toHaveText(/BELL-[A-Z0-9]{4}/);
  const roomCode = (await roomCodeLocator.innerText()).trim();

  const playerPages = [];
  for (let index = 1; index <= 5; index += 1) {
    const playerContext = await browser.newContext();
    playerContexts.push(playerContext);
    const page = await playerContext.newPage();
    await page.goto(`${baseURL}/?debug_user=p${index}&debug_name=Player%20${index}`);
    await page.getByLabel("房间码").fill(roomCode);
    await page.getByRole("button", { name: "加入" }).click();
    await expect(page.getByLabel("Players").getByText(`Player ${index}`)).toBeVisible();
    playerPages.push(page);
  }

  await expect(storyteller.getByRole("heading", { name: "玩家 5/5" })).toBeVisible();
  await storyteller.getByRole("button", { name: "自动分配" }).click();

  await expect(storyteller.locator(".token-role").filter({ hasText: "小恶魔 / Imp" })).toBeVisible();
  await expect(playerPages[0].getByText("洗衣妇 / Washerwoman")).toBeVisible();
  await expect(playerPages[0].getByText("小恶魔 / Imp")).not.toBeVisible();
  await expect(playerPages[0].getByRole("heading", { name: "魔典" })).not.toBeVisible();

  await storyteller.getByRole("button", { name: "开始游戏" }).click();
  await expect(storyteller.getByLabel("Current phase").getByText("第一夜")).toBeVisible();

  await storyteller.getByRole("button", { name: "发送私密信息" }).click();
  await expect(playerPages[0].getByText("今晚你获得了一条私密信息。")).toBeVisible();
  await expect(playerPages[1].getByText("今晚你获得了一条私密信息。")).not.toBeVisible();

  await Promise.all(playerContexts.map((context) => context.close()));
  await storytellerContext.close();
});
