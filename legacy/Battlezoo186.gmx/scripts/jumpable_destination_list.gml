var current_planet = argument0;
var d_list = ds_list_create();
var to_check_list = ds_list_create();
var checked_list = ds_list_create();
var count = 0

ds_list_add(to_check_list,current_planet);
//trace (ds_list_size(to_check_list));
while ds_list_size(to_check_list) > 0 && count < 100
{
    //trace ("hello");
    var planet_processed = ds_list_find_value(to_check_list,0);
    
    with planet_processed
    {
        for (var i = 0; i < ds_list_size(adjacent_planet_list); i+=1)
        {
            var p = ds_list_find_value(adjacent_planet_list,i);
            if ds_list_find_index(checked_list,p) = -1
            {
                if ds_list_find_index(to_check_list,p) = -1
                {
                    ds_list_add(to_check_list,p);
                }
            }
            
        }
         ds_list_delete(to_check_list,0);
         ds_list_add(checked_list,self.id);   
         if self.id != current_planet
         {
            ds_list_add(d_list,self.id);
         }    
    }
}

return d_list;

/*

var potential_destinations = ds_list_create();
                var checked_destinations = ds_list_create();
                //current_planet = my_player.current_pusher;
                for (var i0=0; i0<ds_list_size(current_planet.adjacent_planet_list); i0+=1)
                {
            
                    var d_planet0 = ds_list_find_value(current_planet.adjacent_planet_list,i0);
                    ds_list_add(checked_destinations,d_planet0);
                    var d_empty_spaces0 = ds_map_find_value(d_planet0.p_buildings,"0");
                    if d_empty_spaces0 > 0
                    {
                        ds_list_add(potential_destinations,d_planet0);
                    }
                    for (var i1=0; i1<ds_list_size(d_planet0.adjacent_planet_list); i1+=1)
                    {
                        var d_planet0 = ds_list_find_value(current_planet.adjacent_planet_list,i0);
                        if ds_list_find_index(checked_destinations,
                    }
                    
                    