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
import { useToast } from 'thefactory-ui/web'
import {
  scopeWorkEventConcerns,
  supervisorChatContext,
  supervisorResume,
} from '@core/workQueue/scopeWork'
import {
  SCOPE_WORK_COPY,
  SCOPE_WORK_REFRESH_DELAY_MS,
  SCOPE_WORK_REFRESH_EVENTS,
} from '@core/workQueue/scopeWorkConstants'
import type { ScopeSupervisorDrawerState } from '@core/workQueue/scopeWorkTypes'
import { renderLaunchModelChip } from '@ui/components/agents/RunModelChipConnected'
import { useNavigateToResource } from './useNavigateToResource'
import type { UseScopeSupervisor } from './useScopeSupervisorTypes'

/**
 * A page's queue and supervisor, read once and kept current on the run and
 * story events of its scope — nothing without one — with the supervisor
 * drawer's state and what its rows and asks open. The drawer takes the docked
 * chat's place: opening one closes the other. An answer goes to the stopped run's resume route; its
 * ask leaves at once and comes back with a toast when refused.
 */
export function useScopeSupervisor(scope: WorkQueueScope | undefined): UseScopeSupervisor {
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
  const [drawer, setDrawer] = useState<ScopeSupervisorDrawerState>({ open: false })
  const [chatCollapsed, setChatCollapsed] = useState(true)

  const refreshRef = useRef(() => {})
  refreshRef.current = () => {
    queue.refresh()
    supervisor.refresh()
  }
  const scopeKey = scope ? JSON.stringify(scope) : undefined
  const groupId = scope?.kind === 'group' ? scope.groupId : undefined
  const memberKey = useMemo(
    () => (groups.find((g) => g.id === groupId)?.projects ?? []).join('\n'),
    [groups, groupId],
  )

  useEffect(() => {
    if (!scopeKey) return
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

  const toggleDrawer = useCallback(() => {
    setChatCollapsed(true)
    setDrawer((prev) => (prev.open ? { open: false } : { open: true }))
  }, [])
  const closeDrawer = useCallback(() => setDrawer({ open: false }), [])
  const openQueue = useCallback((entryKey: string) => {
    setChatCollapsed(true)
    setDrawer({ open: true, tab: 'queue', highlightKey: entryKey })
  }, [])
  const onChatCollapsedChange = useCallback((next: boolean) => {
    setChatCollapsed(next)
    if (!next) setDrawer({ open: false })
  }, [])
  const dockedChat = useMemo(
    () => ({ collapsed: drawer.open || chatCollapsed, onCollapsedChange: onChatCollapsedChange }),
    [drawer.open, chatCollapsed, onChatCollapsedChange],
  )

  const onOpenWork = useCallback(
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

  const chat = useMemo(
    () => (scopeKey ? supervisorChatContext(JSON.parse(scopeKey) as WorkQueueScope) : undefined),
    [scopeKey],
  )
  const onOpenChat = useCallback(() => {
    if (chat) navigateToResource({ kind: 'chat', context: chat })
  }, [navigateToResource, chat])

  const links = useMemo(() => ({ onResourceLink: navigateToResource }), [navigateToResource])

  const renderFallbackChip = useCallback(
    (slot: LaunchModelChipSlot) => (chat ? renderLaunchModelChip(slot, chat) : null),
    [chat],
  )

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

  return {
    queue,
    supervisor: shownSupervisor,
    drawer,
    dockedChat,
    toggleDrawer,
    closeDrawer,
    openQueue,
    onOpenRun,
    onOpenChat,
    onAnswer,
    onOpenWork,
    links,
    renderFallbackChip,
  }
}
