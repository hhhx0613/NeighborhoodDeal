import { Link } from 'react-router-dom';
import { GROUP_STATUS_LABELS, formatDate, groupTone } from '../../utils/format';

export default function GroupCard({ group }) {
  return (
    <article className={`group-card ${groupTone(group.id)}`}>
      <div className="group-intro">
        <span className="pill">{group.category}</span>
        <span className="pill">{GROUP_STATUS_LABELS[group.status] ?? group.status}</span>
        <h3>{group.title}</h3>
        <p>{group.organizer_name ? `Organizer: ${group.organizer_name}` : `Group #${group.id}`}</p>
        <div className="abstract-shapes" />
      </div>
      <div className="group-card-foot">
        <span>
          {group.deadline ? `Closes ${formatDate(group.deadline)}` : 'Neighbourhood group buy'}
        </span>
        <Link to={`/groups/${group.id}`}>View group →</Link>
      </div>
    </article>
  );
}