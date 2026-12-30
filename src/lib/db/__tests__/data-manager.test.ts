import { dataManager } from "../data-manager";
import { prisma } from "../prisma";

jest.mock("../prisma", () => ({
  prisma: {
    $queryRaw: jest.fn(),
    rateLimit: {
      deleteMany: jest.fn(),
    },
  },
}));

jest.mock("@/utils/logger", () => ({
  logger: {
    log: jest.fn(),
    error: jest.fn(),
  },
}));

const db = prisma as unknown as {
  $queryRaw: jest.Mock;
  rateLimit: { deleteMany: jest.Mock };
};

describe("dataManager.clearRateLimits", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    db.$queryRaw.mockResolvedValue([{ 1: 1 }]);
    db.rateLimit.deleteMany.mockResolvedValue({ count: 0 });
  });

  it("保存されているレート制限レコードをすべて削除する", async () => {
    await dataManager.clearRateLimits();

    expect(db.rateLimit.deleteMany).toHaveBeenCalledTimes(1);
  });

  it("削除に失敗したら例外を呼び出し元へ返す", async () => {
    db.rateLimit.deleteMany.mockRejectedValue(new Error("delete failed"));

    await expect(dataManager.clearRateLimits()).rejects.toThrow("delete failed");
  });
});
