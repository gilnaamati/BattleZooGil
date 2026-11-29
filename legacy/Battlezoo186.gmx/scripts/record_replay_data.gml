var actor = argument0;
var data = argument1;
if global.replay_record = true
{
    with global.replay_control
    {
        var current_data = ds_map_find_value(replay_data_map,actor.replay_index)
        //trace ("current:")
        //trace (current_data);
        var new_data = current_data + data
        ds_map_replace(replay_data_map,actor.replay_index,new_data);
        //trace ("new:");
        //trace (new_data);
    }
}