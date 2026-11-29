

var actor = argument0;
if global.replay_record = true
{
    with global.replay_control
    {    
        ds_map_replace(replay_data_map,actor.replay_index,">");
    }
}
