if global.replay_record = true
{
    
    var actor = argument0
    
    with global.replay_control
    {
       
        var data_string = "<" + "Q" + string(actor.actor_number) + "q" + "N" + string(actor.id_number) + "n" + "T" + string(actor.team) + "t" + "C" + string(actor.x) + ":" + string(actor.y) + "c"
        
        if ds_queue_size(replay_open_indexes) = 0
        {
            var replay_index = ds_map_size(replay_data_map);  
            ds_map_add(replay_data_map,replay_index,data_string);
            //trace ("<" + "Q" + string(actor.actor_number) + "q" + "N" + string(actor.id_number) + "n" + "T" + string(actor.team) + "t" + "C" + string(actor.x) + ":" + string(actor.y) + "c" + "A" + string(angle) + "a" + "S" + string(actor.speed) + "s")
        }
        else if ds_queue_size(replay_open_indexes) > 0
        {
            var replay_index = ds_queue_dequeue(replay_open_indexes);
            ds_map_replace(replay_data_map,replay_index,data_string);
            //ds_map_replace(replay_data_map,replay_index,"<" + "Q" + string(actor.actor_number) + "q" + "N" + string(actor.id_number) + "n" + "T" + string(actor.team) + "t" + "C" + string(actor.x) + ":" + string(actor.y) + "c" + "A" + string(angle) + "a" + "S" + string(actor.speed) + "s" );
        }
            
        actor.replay_index = replay_index;
        
    }
}