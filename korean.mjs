/**
 * Common Korean words, written by hand. A word that can be a topic of a blog
 * does not belong in PLAIN; one that only says something next to another word
 * ("기본 문법") goes in VAGUE_KO.
 */
const list = text => text.trim().split(/\s+/);

/**
 * Never part of a keyword: adverbs, pronouns, pointing and asking words, adjectives.
 * One-letter pronouns are listed with their particles ("제가"), which stay on them.
 * "요건" is left out: it is also a requirement.
 */
export const PLAIN = new Set(list(`
하나 개의 여러 사이 끼리 때도 후에 전에 통해 위해 대해 따라 각각 모든 다른 같은 때문 정도 다음 이전 이번
사용하여 이용하여 통하여 위하여 대하여 의해 비해 관해 인해 통한 위한 대한 관한 따른
우리 저희 여러분 당신 자기 자신 누구 누군가 무엇 무언가 뭔가 여기 거기 저기 이곳 그곳 어디 언제 얼마나 얼마 어떻게
이것 그것 저것 이런 그런 저런 어떤 어느 아무 무슨 이렇게 그렇게 저렇게 이러한 그러한 해당 아래 왼쪽 오른쪽
그리고 그러나 하지만 그래서 따라서 또한 혹은 또는 즉 그런데 그러면 그럼 그러니 그래 그래도 게다가 한편 반면 만약 만일 비록 왜냐하면
가장 매우 아주 너무 정말 진짜 훨씬 더욱 별로 전혀 거의 조금 약간 많이 굉장히 상당히 무척 꽤 제일 매번 한번
바로 먼저 이미 아직 항상 언제나 다시 계속 자주 가끔 종종 보통 대부분 모두 전부 함께 같이 서로 직접 스스로 제대로 새로
오래 우선 아예 역시 특히 물론 사실 아마 결국 주로 단지 단순히 오직 오히려 혹시 이제 지금 현재 요즘 최근 나중 당시 그동안 처음 마지막 이후 이상 이하 이외
번째 첫째 둘째 가지 사람들 분들 동안 대신 만큼 덕분
실제 실제로 미리 따로 그대로 빨리 천천히 그냥 굳이 예전 오랜만 중간중간 아니라 이건 그건 저건 이게 그게 이걸 그걸 저걸 뭐가 뭘 것들 들어 만들어 없이 거나 이라면
나는 내가 나를 나의 나도 나만 나와 나랑 내게 나에게 나한테 나로서 나처럼 나보다
저는 제가 저를 저의 저도 저만 저와 저랑 제게 저에게 저한테 저로서 저처럼 저보다
너는 네가 니가 너를 너의 너도 너만 너와 너랑 네게 너에게 너한테 너처럼 너보다
그는 그가 그를 그의 그도 그와 그에게 그녀 그들 이들 저들 너희 우리들 저희들 이분 그분 저분 누가 누굴 누구나
이거 그거 저거 저게 이것들 그것들 저것들 이때 그때 이날 그날 여기서 거기서 저기서
좋은 나쁜 많은 적은 작은 새로운 비슷한 이른 않은 없는 있는 아닌 싶은 쉬운 어려운 중요한 필요한 가능한
으로 으로부터 에서 에서는 에서의 으로는 에게 에게는 까지 부터 처럼 보다 마다 이나 라는 라고 이라는 이라고 에는 와의 과의
`));

/** Fine inside a phrase, but no topic alone. A tag or glossary entry overrides this. */
export const VAGUE_KO = new Set(list(`
개요 결과 결론 경우 과정 구성 구현 기능 내용 문제 방법 방식 부분 사용 상황 설명 설정 소개 시작 예시 예제 요약 이유 적용
전체 접근 정리 증가 감소 차이 처리 참고 특징 확인 효과
이야기 사람 시간 생각 고민 마무리 필요 도움 영향 특정 추가 변경 기본 지원 이해 역할 관점 목적 기준 시점 문제점 종류
형태 위치 작업 중간 오늘 내일 어제 하루 의미 존재 가능 진행 발생 포함 제공 관련 활용 대상 조건 단계
정보 자료 질문 핵심 포인트 느낌 변화 예상 현실 한눈 흐름 준비 선택 비교 규모 범위 기간 시기 내부 외부 기존 자체 본인 기반 크기 모양 사이트
`));

/** Words that point at something on the page: "아래 그림", "위 표". */
export const POINTING = /^(아래|위|다음|왼쪽|오른쪽)(의|와|에|쪽)?$/;
