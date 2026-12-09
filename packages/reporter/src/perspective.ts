/** charter 视角 tag -> 中文名(与评审清单一致;展示用「中文名(tag)」,tag 本身不翻译) */
export const PERSPECTIVE_LABELS: Record<string, string> = {
  'charter:persona': '角色代入',
  'charter:edge-input': '边界输入',
  'charter:numbers-copy': '数字与文案',
  'charter:state-recovery': '状态恢复',
  'charter:error-path': '错误路径',
  'charter:inverse': '反向结果',
}

/** 视角展示名:枚举内返回「中文名(tag)」,枚举外(历史数据/未知 tag)原样返回 */
export function perspectiveLabel(perspective: string): string {
  const label = PERSPECTIVE_LABELS[perspective]
  return label ? `${label}(${perspective})` : perspective
}
