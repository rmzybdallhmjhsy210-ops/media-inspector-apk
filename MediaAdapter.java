package com.mediainspector.player;

import android.content.Context;
import android.net.Uri;
import android.view.LayoutInflater;
import android.view.View;
import android.view.ViewGroup;
import android.widget.TextView;

import androidx.annotation.NonNull;
import androidx.core.content.ContextCompat;
import androidx.recyclerview.widget.RecyclerView;

import java.util.ArrayList;
import java.util.List;

public class MediaAdapter extends RecyclerView.Adapter<MediaAdapter.ViewHolder> {

    public interface OnItemClickListener {
        void onItemClick(MediaItem item);
    }

    private final List<MediaItem> items = new ArrayList<>();
    private final OnItemClickListener listener;
    private Uri selectedUri = null;

    public MediaAdapter(OnItemClickListener listener) {
        this.listener = listener;
    }

    public void setItems(List<MediaItem> newItems) {
        items.clear();
        if (newItems != null) {
            items.addAll(newItems);
        }
        notifyDataSetChanged();
    }

    public void setSelectedUri(Uri uri) {
        this.selectedUri = uri;
        notifyDataSetChanged();
    }

    public void refreshItem(MediaItem updatedItem) {
        if (updatedItem == null) return;
        for (int i = 0; i < items.size(); i++) {
            if (items.get(i).uri.equals(updatedItem.uri)) {
                notifyItemChanged(i);
                return;
            }
        }
    }

    @NonNull
    @Override
    public ViewHolder onCreateViewHolder(@NonNull ViewGroup parent, int viewType) {
        View view = LayoutInflater.from(parent.getContext())
                .inflate(R.layout.item_media_file, parent, false);
        return new ViewHolder(view);
    }

    @Override
    public void onBindViewHolder(@NonNull ViewHolder holder, int position) {
        MediaItem item = items.get(position);
        Context ctx = holder.itemView.getContext();

        boolean isSelected = selectedUri != null && selectedUri.equals(item.uri);
        holder.itemView.setBackgroundResource(
                isSelected ? R.drawable.bg_item_selected : R.drawable.bg_card
        );

        holder.tvFileName.setText(item.name);

        String sizeText = MagicBytesDetector.formatFileSize(item.sizeBytes);
        String meta = sizeText;
        if (item.detection.brand != null && !item.detection.brand.isEmpty()) {
            meta = sizeText + " • " + item.detection.brand;
        }
        holder.tvFileMeta.setText(meta);

        holder.tvHexPreview.setText(
                item.hexPreview.isEmpty() ? "--" : item.hexPreview
        );

        holder.tvFormatBadge.setText(item.detection.format);
        switch (item.detection.category) {
            case PLAYABLE_VIDEO:
                holder.tvFormatBadge.setBackgroundResource(R.drawable.bg_badge_video);
                holder.tvFormatBadge.setTextColor(ContextCompat.getColor(ctx, R.color.accent_emerald));
                break;
            case OTHER_MEDIA:
                holder.tvFormatBadge.setBackgroundResource(R.drawable.bg_badge_other);
                holder.tvFormatBadge.setTextColor(ContextCompat.getColor(ctx, R.color.accent_amber));
                break;
            case UNKNOWN:
            default:
                holder.tvFormatBadge.setBackgroundResource(R.drawable.bg_badge_unknown);
                holder.tvFormatBadge.setTextColor(ContextCompat.getColor(ctx, R.color.accent_red));
                break;
        }

        holder.tvStatus.setText(resolveStatusText(ctx, item));
        holder.tvStatus.setTextColor(resolveStatusColor(ctx, item));

        holder.itemView.setOnClickListener(v -> {
            if (listener != null) {
                listener.onItemClick(item);
            }
        });
    }

    @Override
    public int getItemCount() {
        return items.size();
    }

    private String resolveStatusText(Context ctx, MediaItem item) {
        if (item.playbackStatus == MediaItem.PlaybackStatus.CODEC_ERROR) {
            return ctx.getString(R.string.status_codec_error);
        }
        if (item.detection.kind == MagicBytesDetector.MediaKind.EMPTY) {
            return ctx.getString(R.string.status_empty);
        }
        if (item.detection.kind == MagicBytesDetector.MediaKind.UNKNOWN) {
            return ctx.getString(R.string.status_unknown);
        }
        if (item.detection.kind == MagicBytesDetector.MediaKind.IMAGE) {
            return ctx.getString(R.string.status_image);
        }
        if (item.detection.kind == MagicBytesDetector.MediaKind.AUDIO) {
            return ctx.getString(R.string.status_audio);
        }
        if (item.playbackStatus == MediaItem.PlaybackStatus.PLAYABLE) {
            return ctx.getString(R.string.status_playable);
        }
        if (!item.detection.nativelySupportedCandidate) {
            return ctx.getString(R.string.status_external_hint);
        }
        return ctx.getString(R.string.status_ready);
    }

    private int resolveStatusColor(Context ctx, MediaItem item) {
        if (item.playbackStatus == MediaItem.PlaybackStatus.CODEC_ERROR
                || item.detection.kind == MagicBytesDetector.MediaKind.UNKNOWN
                || item.detection.kind == MagicBytesDetector.MediaKind.EMPTY) {
            return ContextCompat.getColor(ctx, R.color.accent_red);
        }
        if (item.playbackStatus == MediaItem.PlaybackStatus.PLAYABLE) {
            return ContextCompat.getColor(ctx, R.color.accent_emerald);
        }
        if (!item.detection.nativelySupportedCandidate
                && item.detection.kind == MagicBytesDetector.MediaKind.VIDEO) {
            return ContextCompat.getColor(ctx, R.color.accent_amber);
        }
        return ContextCompat.getColor(ctx, R.color.text_secondary);
    }

    static class ViewHolder extends RecyclerView.ViewHolder {
        final TextView tvFileName;
        final TextView tvFormatBadge;
        final TextView tvFileMeta;
        final TextView tvHexPreview;
        final TextView tvStatus;

        ViewHolder(@NonNull View itemView) {
            super(itemView);
            tvFileName = itemView.findViewById(R.id.tvFileName);
            tvFormatBadge = itemView.findViewById(R.id.tvFormatBadge);
            tvFileMeta = itemView.findViewById(R.id.tvFileMeta);
            tvHexPreview = itemView.findViewById(R.id.tvHexPreview);
            tvStatus = itemView.findViewById(R.id.tvStatus);
        }
    }
}
