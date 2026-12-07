import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import type { WorkQueueScope, WorkScope } from 'thefactory-tools/types'
import {
  extractErrorMessage,
  processRunPath,
  useOnWsReopen,
  useProjectsGroups,
  useSupervisor,
  useWorkQueue,
  type LaunchModelChipSlot,
  type SupervisorAnswerView,
  type SupervisorAskView,
  type WorkQueueRowView,
} from 'thefactory-ui/headless'
import { resumeProcessRun, useApi } from 'thefactory-ui/headless/api'
import { QueuePanel, SupervisorPanel, useToast } from 'thefactory-ui/web'
import {
  scopeWorkEventConcerns,
  supervisorResume,
  supervisorChatContext,
} from '@core/workQueue/scopeWork'
import {
  SCOPE_WORK_COPY,
  SCOPE_WORK_REFRESH_DELAY_MS,
  SCOPE_WORK_REFRESH_EVENTS,
} from '@core/workQueue/scopeWorkConstants'
import { renderLaunchModelChip } from '@ui/components/agents/RunModelChipConnected'
import { useNavigateToResource } from '@ui/hooks/useNavigateToResource'

export type ScopeWorkPanelsProps = {
  scope: WorkQueueScope
}

/**
 * A scope's queue beside its supervisor, at the top of the project's Stories,
 * the group's Home and the Assistant page — the queue's states, titles and the
 * work it may add as its route reads them: a row opens its story, an ask its
 * run, an answer goes to the stopped run's resume route — its ask leaves at
 * once and comes back when refused — and Open its chat goes to the chat the
 * supervisor speaks in. Both re-read on the run and story events of the scope.
 */
export default function ScopeWorkPanels({ scope }: ScopeWorkPanelsProps): React.JSX.Element {
  const navigate = useNavigate()
  const navigateToResource = useNavigateToResource()
  const { toast } = useToast()
  const { ws, client } = useApi()
  const { groups } = useProjectsGroups()
  const onError = useCallback(
    (message: string) => toast({ title: message, variant: 'error' }),
    [toast],
  )
  const queue = useWorkQueue(scope, { onError })
  const supervisor = useSupervisor(scope, { onError })
  const [answered, setAnswered] = useState<ReadonlySet<string>>(new Set())

  const refreshRef = useRef(() => {})
  refreshRef.current = () => {
    queue.refresh()
    supervisor.refresh()
  }
  const scopeKey = JSON.stringify(scope)
  const groupId = scope.kind === 'group' ? scope.groupId : undefined
  const memberKey = useMemo(
    () => (groups.find((g) => g.id === groupId)?.projects ?? []).join('\n'),
    [groups, groupId],
  )

  useEffect(() => {
    const stableScope = JSON.parse(scopeKey) as WorkQueueScope
    const memberProjectIds = memberKey ? memberKey.split('\n') : []
    let timer: ReturnType<typeof setTimeout> | undefined
    const offs = SCOPE_WORK_REFRESH_EVENTS.map((event) =>
      ws.on(event, (data: unknown) => {
        if (timer || !scopeWorkEventConcerns(stableScope, memberProjectIds, data)) return
        timer = setTimeout(() => {
          timer = undefined
          refreshRef.current()
        }, SCOPE_WORK_REFRESH_DELAY_MS)
      }),
    )
    return () => {
      if (timer) clearTimeout(timer)
      offs.forEach((off) => off())
    }
  }, [ws, scopeKey, memberKey])

  useOnWsReopen(() => refreshRef.current())

  const onOpen = useCallback(
    (row: WorkQueueRowView) => {
      const entry = row.entry
      if (entry.kind === 'story') {
        navigateToResource({ kind: 'story', projectId: entry.projectId, storyId: entry.storyId })
      } else {
        navigate(
          `/groups/${encodeURIComponent(entry.groupId)}/stories/${encodeURIComponent(entry.groupStoryId)}`,
        )
      }
    },
    [navigate, navigateToResource],
  )

  const onOpenRun = useCallback(
    (runId: string, runScope: WorkScope) => navigate(processRunPath(runScope, runId)),
    [navigate],
  )

  const renderFallbackChip = useCallback(
    (slot: LaunchModelChipSlot) => renderLaunchModelChip(slot, supervisorChatContext(scope)),
    [scope],
  )
  const onOpenChat = useCallback(
    () => navigateToResource({ kind: 'chat', context: supervisorChatContext(scope) }),
    [navigateToResource, scope],
  )

  const links = useMemo(() => ({ onResourceLink: navigateToResource }), [navigateToResource])

  const onAnswer = useCallback(
    (ask: SupervisorAskView, answer: SupervisorAnswerView) => {
      const resume = supervisorResume(ask, answer)
      if (!resume) {
        onOpenRun(ask.runId, ask.scope)
        return
      }
      setAnswered((prev) => new Set(prev).add(ask.key))
      resumeProcessRun({
        path: { runId: ask.runId },
        body: { ...resume, decidedVia: client },
        throwOnError: true,
      })
        .then(() => refreshRef.current())
        .catch((err: unknown) => {
          setAnswered((prev) => {
            const next = new Set(prev)
            next.delete(ask.key)
            return next
          })
          toast({
            title: SCOPE_WORK_COPY.answerFailed,
            description: extractErrorMessage(err, SCOPE_WORK_COPY.answerFailed),
            variant: 'error',
          })
        })
    },
    [client, onOpenRun, toast],
  )

  const shownSupervisor = useMemo(() => {
    const view = supervisor.view
    if (!view || answered.size === 0) return supervisor
    return { ...supervisor, view: { ...view, asks: view.asks.filter((a) => !answered.has(a.key)) } }
  }, [supervisor, answered])

  return (
    <section className="max-h-[45vh] shrink-0 overflow-y-auto border-b border-(--border-subtle) px-4 py-3">
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <QueuePanel queue={queue} onOpen={onOpen} />
        <SupervisorPanel
          supervisor={shownSupervisor}
          onOpenRun={onOpenRun}
          onOpenChat={onOpenChat}
          onAnswer={onAnswer}
          renderFallbackChip={renderFallbackChip}
          links={links}
        />
      </div>
    </section>
  )
}
