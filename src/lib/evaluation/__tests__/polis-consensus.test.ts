/**
 * Tests for PolisConsensus class
 */

import {
  PolisConsensus,
  type GroupRepresentativeComment,
  VoteData,
} from '../polis-consensus';

// モックログ
jest.mock('@/utils/logger', () => ({
  logger: {
    log: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
  },
}));

const topicIds = (count: number): string[] =>
  Array.from({ length: count }, (_, index) => `t${index}`);

const unanimousVotes = (): VoteData[] => {
  const votes: VoteData[] = [];
  for (let participant = 0; participant < 5; participant += 1) {
    for (const tid of topicIds(2)) {
      votes.push({ pid: `a${participant}`, tid, vote: 1 });
    }
  }
  return votes;
};

const oneDissentVotes = (): VoteData[] => {
  const votes: VoteData[] = [];
  for (let participant = 0; participant < 5; participant += 1) {
    for (const tid of topicIds(2)) {
      const dissent = tid === 't1' && participant === 4;
      votes.push({ pid: `a${participant}`, tid, vote: dissent ? -1 : 1 });
    }
  }
  return votes;
};

const twoGroupVotes = (): VoteData[] => {
  const votes: VoteData[] = [];
  for (let participant = 0; participant < 6; participant += 1) {
    for (const [index, tid] of topicIds(6).entries()) {
      votes.push({ pid: `a${participant}`, tid, vote: index < 3 ? 1 : -1 });
      votes.push({ pid: `b${participant}`, tid, vote: index < 3 ? -1 : 1 });
    }
  }
  return votes;
};

const representativeKeys = (
  comments: Record<number, GroupRepresentativeComment[]>,
): string[] =>
  Object.values(comments)
    .flat()
    .map((comment) =>
      [
        comment.tid,
        comment.voteType,
        comment.agreeRatio,
        comment.disagreeRatio,
        comment.pValue,
      ].join(':'),
    )
    .sort();

describe('PolisConsensus', () => {
  test('should handle empty vote data', () => {
    const polis = new PolisConsensus([]);
    const result = polis.runAnalysis();

    expect(result.groupAwareConsensus).toEqual({});
    expect(result.groupRepresentativeComments).toEqual({});
  });

  test('should handle minimal vote data', () => {
    const votes: VoteData[] = [
      { pid: 'user1', tid: 'topic1', vote: 1 },
      { pid: 'user1', tid: 'topic2', vote: -1 },
      { pid: 'user2', tid: 'topic1', vote: 1 },
      { pid: 'user2', tid: 'topic2', vote: 1 },
    ];

    const polis = new PolisConsensus(votes);
    const result = polis.runAnalysis();

    expect(result).toHaveProperty('groupAwareConsensus');
    expect(result).toHaveProperty('groupRepresentativeComments');
  });

  test('should handle sufficient vote data for analysis', () => {
    const participants = ['user1', 'user2', 'user3', 'user4', 'user5'];
    const topics = ['topic1', 'topic2', 'topic3', 'topic4', 'topic5'];
    const votes: VoteData[] = [];

    participants.forEach((pid, participantIndex) => {
      topics.forEach((tid, topicIndex) => {
        votes.push({
          pid,
          tid,
          vote: (participantIndex + topicIndex) % 2 === 0 ? 1 : -1,
        });
      });
    });

    const result = new PolisConsensus(votes).runAnalysis();

    expect(Object.keys(result.groupAwareConsensus).sort()).toEqual(
      [...topics].sort(),
    );
  });

  test('代表コメントの合意率とp値が入力の投票と整合する', () => {
    const topics = topicIds(6);
    const result = new PolisConsensus(twoGroupVotes()).runAnalysis();

    expect(Object.keys(result.groupAwareConsensus).sort()).toEqual(topics);

    const comments = Object.values(
      result.groupRepresentativeComments,
    ).flat();
    expect(comments.length).toBeGreaterThan(0);

    for (const comment of comments) {
      expect(topics).toContain(comment.tid);
      expect(comment.pValue).toBeGreaterThan(0);
      expect(comment.pValue).toBeLessThanOrEqual(1);
      expect(comment.adjustedPValue).toBeGreaterThanOrEqual(comment.pValue);
    }

    const t0Ratios = comments
      .filter((comment) => comment.tid === 't0')
      .map((comment) => `${comment.agreeRatio}/${comment.disagreeRatio}`)
      .sort();
    expect(t0Ratios).toEqual(['0/1', '1/0']);
  });

  test('全員一致の合意スコアは1人反対より高い', () => {
    const unanimous = new PolisConsensus(unanimousVotes()).runAnalysis()
      .groupAwareConsensus;
    const dissent = new PolisConsensus(oneDissentVotes()).runAnalysis()
      .groupAwareConsensus;

    expect(Object.keys(unanimous).sort()).toEqual(Object.keys(dissent).sort());
    for (const tid of Object.keys(unanimous)) {
      expect(unanimous[tid]).toBeGreaterThan(dissent[tid]);
    }
  });

  test('同じ入力の再実行で合意スコアと代表の集合が一致する', () => {
    const first = new PolisConsensus(twoGroupVotes()).runAnalysis();
    const second = new PolisConsensus(twoGroupVotes()).runAnalysis();

    expect(second.groupAwareConsensus).toEqual(first.groupAwareConsensus);
    expect(representativeKeys(second.groupRepresentativeComments)).toEqual(
      representativeKeys(first.groupRepresentativeComments),
    );
  });

  test('should handle sparse data with SVD fallback', () => {
    const participants = Array.from({ length: 10 }, (_, i) => `user${i + 1}`);
    const topics = Array.from({ length: 10 }, (_, i) => `topic${i + 1}`);
    const votes: VoteData[] = [];

    participants.forEach((pid, participantIndex) => {
      topics.forEach((tid, topicIndex) => {
        if ((participantIndex + topicIndex) % 5 === 0) {
          votes.push({
            pid,
            tid,
            vote: participantIndex % 2 === 0 ? 1 : -1,
          });
        }
      });
    });

    const polis = new PolisConsensus(votes);
    const result = polis.runAnalysis();

    expect(result).toHaveProperty('groupAwareConsensus');
    expect(result).toHaveProperty('groupRepresentativeComments');
  });

  test('should get clustering result', () => {
    const votes: VoteData[] = [
      { pid: 'user1', tid: 'topic1', vote: 1 },
      { pid: 'user2', tid: 'topic1', vote: 1 },
      { pid: 'user3', tid: 'topic1', vote: -1 },
    ];

    const polis = new PolisConsensus(votes);
    polis.runAnalysis();
    const clustering = polis.getClusteringResult();

    expect(clustering).toHaveProperty('clusterLabels');
    expect(clustering).toHaveProperty('pcaResult');
  });

  test('should get participant clusters', () => {
    const votes: VoteData[] = [
      { pid: 'user1', tid: 'topic1', vote: 1 },
      { pid: 'user1', tid: 'topic2', vote: -1 },
      { pid: 'user2', tid: 'topic1', vote: 1 },
      { pid: 'user2', tid: 'topic2', vote: 1 },
      { pid: 'user3', tid: 'topic1', vote: -1 },
      { pid: 'user3', tid: 'topic2', vote: -1 },
    ];

    const polis = new PolisConsensus(votes);
    polis.runAnalysis();
    const participantClusters = polis.getParticipantClusters();

    // 十分なデータがある場合のみテスト
    if (Object.keys(participantClusters).length > 0) {
      expect(participantClusters).toHaveProperty('user1');
      expect(participantClusters).toHaveProperty('user2');
      expect(participantClusters).toHaveProperty('user3');
    } else {
      // データ不足の場合は空のオブジェクトが返される
      expect(participantClusters).toEqual({});
    }
  });

  test('should test exact minimum requirements scenario', () => {
    // あなたの報告通りのデータ：ユーザー1が2投票、ユーザー2が1投票
    const votes: VoteData[] = [
      // ユーザー1による2件の投票
      { pid: 'user1', tid: 'topic1', vote: 1 },   // 投稿1に賛成
      { pid: 'user1', tid: 'topic2', vote: -1 },  // 投稿2に反対
      
      // ユーザー2による1件の投票  
      { pid: 'user2', tid: 'topic1', vote: 1 },   // 投稿1に賛成
    ];

    console.log('テストデータ検証:');
    const participants = [...new Set(votes.map(v => v.pid))];
    const topics = [...new Set(votes.map(v => v.tid))];
    console.log('参加者数:', participants.length, participants);
    console.log('投稿数:', topics.length, topics);
    console.log('投票数:', votes.length);

    const polis = new PolisConsensus(votes);
    const result = polis.runAnalysis();
    
    console.log('分析結果:');
    console.log('groupAwareConsensus keys:', Object.keys(result.groupAwareConsensus).length);
    console.log('groupRepresentativeComments keys:', Object.keys(result.groupRepresentativeComments).length);

    // 最小要件（参加者2人、投稿2件）を満たしているので、何らかの結果が返されるべき
    expect(result).toHaveProperty('groupAwareConsensus');
    expect(result).toHaveProperty('groupRepresentativeComments');
    
    // この場合、分析が実行されるかどうかを確認
    const hasResults = Object.keys(result.groupAwareConsensus).length > 0 || 
                      Object.keys(result.groupRepresentativeComments).length > 0;
    
    console.log('分析が実行されたか:', hasResults);
    
    // 詳細な結果を表示
    if (hasResults) {
      console.log('groupAwareConsensus:', result.groupAwareConsensus);
      console.log('groupRepresentativeComments:', result.groupRepresentativeComments);
      
      // クラスタリング結果も確認
      const clustering = polis.getClusteringResult();
      console.log('clusterLabels:', clustering.clusterLabels);
      console.log('pcaResult dimensions:', clustering.pcaResult.length, 'x', clustering.pcaResult[0]?.length || 0);
    }
  });
});