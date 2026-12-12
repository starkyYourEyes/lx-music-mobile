import { Component } from 'react'
import { ActionSheetDialog } from '@/components/ui/ActionSheet'
import { attachDialogHost, type HostedDialog } from '../dialogHost'
import FeedbackDialog from './FeedbackDialog'

export default class DialogHost extends Component {
  state = { dialogs: [] as HostedDialog[] }
  private detach?: () => void

  componentDidMount() {
    this.detach = attachDialogHost((dialogs, onCommit) => { this.setState({ dialogs }, onCommit) })
  }

  componentWillUnmount() {
    this.detach?.()
  }

  render() {
    return <>{this.state.dialogs.map(({ key, request, dismiss }) => {
      switch (request.type) {
        case 'sheet': return <ActionSheetDialog key={key} {...request.options} dismiss={dismiss} />
        case 'alert': return <FeedbackDialog key={key} {...request.options} dismiss={dismiss} />
        default: return null
      }
    })}</>
  }
}
