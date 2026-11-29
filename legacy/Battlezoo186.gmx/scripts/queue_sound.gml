//var m = global.sound_player;

var source = argument0;
var s = argument1;
var v = argument2;

var in_range = false
/*
with obj_man_2
{
    if point_distance(x,y,source.x,source.y) < MAX_SOUND_DIST
    {
        in_range = true;
    }

}

if in_range = true
{
    
    var nearest_pilot = instance_nearest(source.x,source.y,obj_man_2);
    var sound_distance = point_distance(source.x,source.y,nearest_pilot.x,nearest_pilot.y);
    var volume = ((MAX_SOUND_DIST - sound_distance)/MAX_SOUND_DIST) * v;
    
    var new_sound = ds_map_create();
    ds_map_add(new_sound,"sound",ds_map_find_value(m.sound_map,s));
    ds_map_add(new_sound,"volume",volume);
    ds_queue_enqueue(m.sound_q,new_sound);
}

//trace(ds_map_find_value(m.sound_map,s));