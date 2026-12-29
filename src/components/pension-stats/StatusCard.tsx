import Preact from 'preact/compat';


interface Props {
  status: { color: string; icon: Preact.ReactNode; message: string };
}

const StatusCard: Preact.FC<Props> = ({ status }) => {
  return (
    <div className={`p-4 rounded-xl border ${status.color}`}>
      <div className="flex items-start gap-3">
        {status.icon}
        <p className="text-sm">{status.message}</p>
      </div>
    </div>
  );
};

export default StatusCard;
